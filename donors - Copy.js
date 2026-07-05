const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const verifyToken = require('../middleware/auth');

router.use(verifyToken);

// GET /api/donors  ?search=&bloodGroup=
router.get('/', async (req, res) => {
  try {
    const { search, bloodGroup } = req.query;
    let sql = 'SELECT * FROM Donor WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (Name LIKE ? OR Phone_Number LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (bloodGroup) {
      sql += ' AND Blood_Group = ?';
      params.push(bloodGroup);
    }
    sql += ' ORDER BY Donor_ID DESC';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch donors.' });
  }
});

// GET /api/donors/:id
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM Donor WHERE Donor_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Donor not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch donor.' });
  }
});

// POST /api/donors
router.post('/', async (req, res) => {
  try {
    const { name, age, gender, bloodGroup, phoneNumber, address } = req.body;
    if (!name || !age || !gender || !bloodGroup || !phoneNumber) {
      return res.status(400).json({ success: false, message: 'Missing required fields.' });
    }
    const [result] = await pool.query(
      'INSERT INTO Donor (Name, Age, Gender, Blood_Group, Phone_Number, Address) VALUES (?, ?, ?, ?, ?, ?)',
      [name, age, gender, bloodGroup, phoneNumber, address || null]
    );
    res.status(201).json({ success: true, message: 'Donor added successfully.', donorId: result.insertId });
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'A donor with this phone number already exists.' });
    }
    res.status(500).json({ success: false, message: 'Failed to add donor.' });
  }
});

// PUT /api/donors/:id
router.put('/:id', async (req, res) => {
  try {
    const { name, age, gender, bloodGroup, phoneNumber, address } = req.body;
    const [result] = await pool.query(
      `UPDATE Donor SET Name=?, Age=?, Gender=?, Blood_Group=?, Phone_Number=?, Address=?
       WHERE Donor_ID=?`,
      [name, age, gender, bloodGroup, phoneNumber, address || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Donor not found.' });
    res.json({ success: true, message: 'Donor updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update donor.' });
  }
});

// DELETE /api/donors/:id
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM Donor WHERE Donor_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Donor not found.' });
    res.json({ success: true, message: 'Donor deleted successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete donor.' });
  }
});

// GET /api/donors/:id/eligibility  -> checks 90-day rule
router.get('/:id/eligibility', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT Last_Donation_Date FROM Donor WHERE Donor_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Donor not found.' });

    const lastDate = rows[0].Last_Donation_Date;
    if (!lastDate) return res.json({ success: true, eligible: true, message: 'No prior donations on record.' });

    const daysSince = Math.floor((new Date() - new Date(lastDate)) / (1000 * 60 * 60 * 24));
    const eligible = daysSince >= 90;
    res.json({
      success: true,
      eligible,
      daysSinceLastDonation: daysSince,
      daysRemaining: eligible ? 0 : 90 - daysSince,
      message: eligible ? 'Donor is eligible to donate.' : `Donor must wait ${90 - daysSince} more day(s).`
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to check eligibility.' });
  }
});

module.exports = router;
