const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const auth = require('../middleware/auth');

// Get dashboard statistics
router.get('/stats', auth, dashboardController.getDashboardStats);

// Get weekly anomalies data
router.get('/anomalies/weekly', auth, dashboardController.getWeeklyAnomalies);

// Get anomaly statistics by type
router.get('/anomalies/types', auth, dashboardController.getAnomalyTypeStats);

module.exports = router; 