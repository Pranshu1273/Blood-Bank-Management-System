const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const verifyToken = require('../middleware/auth');

router.use(verifyToken);

// GET /api/hospitals ?search=
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let sql = 'SELECT * FROM Hospital WHERE 1=1';
    const params = [];
    if (search) {
      sql += ' AND Hospital_Name LIKE ?';
      params.push(`%${search}%`);
    }
    sql += ' ORDER BY Hospital_ID DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch hospitals.' });
  }
});

// GET /api/hospitals/:id
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM Hospital WHERE Hospital_ID = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch hospital.' });
  }
});

// POST /api/hospitals
router.post('/', async (req, res) => {
  try {
    const { hospitalName, address, contactNumber, email } = req.body;
    if (!hospitalName || !address || !contactNumber) {
      return res.status(400).json({ success: false, message: 'Missing required fields.' });
    }
    const [result] = await pool.query(
      'INSERT INTO Hospital (Hospital_Name, Address, Contact_Number, Email) VALUES (?, ?, ?, ?)',
      [hospitalName, address, contactNumber, email || null]
    );
    res.status(201).json({ success: true, message: 'Hospital added successfully.', hospitalId: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to add hospital.' });
  }
});

// PUT /api/hospitals/:id
router.put('/:id', async (req, res) => {
  try {
    const { hospitalName, address, contactNumber, email } = req.body;
    const [result] = await pool.query(
      'UPDATE Hospital SET Hospital_Name=?, Address=?, Contact_Number=?, Email=? WHERE Hospital_ID=?',
      [hospitalName, address, contactNumber, email || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    res.json({ success: true, message: 'Hospital updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update hospital.' });
  }
});

// DELETE /api/hospitals/:id
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM Hospital WHERE Hospital_ID = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    res.json({ success: true, message: 'Hospital deleted successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete hospital.' });
  }
});

module.exports = router;
