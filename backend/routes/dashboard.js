const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');

// Get dashboard statistics
router.get('/stats', dashboardController.getDashboardStats);

// Get weekly anomalies data
router.get('/anomalies/weekly', dashboardController.getWeeklyAnomalies);

module.exports = router; 