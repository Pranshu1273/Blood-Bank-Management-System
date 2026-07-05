const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const verifyToken = require('../middleware/auth');

// GET /api/dashboard/stats
router.get('/stats', verifyToken, async (req, res) => {
  try {
    const [[donorCount]] = await pool.query('SELECT COUNT(*) AS total FROM Donor');
    const [[hospitalCount]] = await pool.query('SELECT COUNT(*) AS total FROM Hospital');
    const [[requestCount]] = await pool.query('SELECT COUNT(*) AS total FROM Blood_Request');
    const [[pendingCount]] = await pool.query(
      "SELECT COUNT(*) AS total FROM Blood_Request WHERE Request_Status = 'Pending'"
    );
    const [[donationCount]] = await pool.query('SELECT COUNT(*) AS total FROM Donation');
    const [[unitsCollected]] = await pool.query('SELECT COALESCE(SUM(Units_Donated),0) AS total FROM Donation');
    const [stock] = await pool.query('SELECT * FROM vw_stock_status');
    const [[totalUnits]] = await pool.query('SELECT COALESCE(SUM(Units_Available),0) AS total FROM Blood_Stock');
    const [recentDonations] = await pool.query('SELECT * FROM vw_donation_history LIMIT 5');
    const [recentRequests] = await pool.query('SELECT * FROM vw_request_details LIMIT 5');

    res.json({
      success: true,
      data: {
        totalDonors: donorCount.total,
        totalHospitals: hospitalCount.total,
        totalRequests: requestCount.total,
        pendingRequests: pendingCount.total,
        totalDonations: donationCount.total,
        totalUnitsCollected: unitsCollected.total,
        totalStockUnits: totalUnits.total,
        stockByGroup: stock,
        recentDonations,
        recentRequests
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats.' });
  }
});

module.exports = router;
