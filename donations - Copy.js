const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const verifyToken = require('../middleware/auth');

router.use(verifyToken);

// GET /api/donations  ?donorId=
router.get('/', async (req, res) => {
  try {
    const { donorId } = req.query;
    let sql = 'SELECT * FROM vw_donation_history WHERE 1=1';
    const params = [];
    if (donorId) {
      sql += ' AND Donor_ID = ?';
      params.push(donorId);
    }
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch donation history.' });
  }
});

// POST /api/donations  -> uses sp_record_donation (enforces 90-day eligibility rule)
router.post('/', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { donorId, unitsDonated, donationDate } = req.body;
    if (!donorId || !unitsDonated || !donationDate) {
      return res.status(400).json({ success: false, message: 'Missing required fields.' });
    }

    await conn.query('CALL sp_record_donation(?, ?, ?, @message)', [donorId, unitsDonated, donationDate]);
    const [[{ message }]] = await conn.query('SELECT @message AS message');

    if (message.startsWith('Donor not eligible')) {
      return res.status(409).json({ success: false, message });
    }
    res.status(201).json({ success: true, message });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to record donation.' });
  } finally {
    conn.release();
  }
});

// DELETE /api/donations/:id  -> also reverses the stock addition
router.delete('/:id', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT d.Units_Donated, dn.Blood_Group FROM Donation d
       JOIN Donor dn ON d.Donor_ID = dn.Donor_ID WHERE d.Donation_ID = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Donation record not found.' });
    }
    const { Units_Donated, Blood_Group } = rows[0];

    await conn.query('DELETE FROM Donation WHERE Donation_ID = ?', [req.params.id]);
    await conn.query(
      'UPDATE Blood_Stock SET Units_Available = GREATEST(0, Units_Available - ?) WHERE Blood_Group = ?',
      [Units_Donated, Blood_Group]
    );
    await conn.commit();
    res.json({ success: true, message: 'Donation record deleted and stock adjusted.' });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete donation record.' });
  } finally {
    conn.release();
  }
});

module.exports = router;
