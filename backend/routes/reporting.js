const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { check, validationResult } = require('express-validator');
const Anomaly = require('../models/Anomaly');
const AnomalyLog = require('../models/AnomalyLog');
const Camera = require('../models/Camera');

// @route   GET api/reporting/summary
// @desc    Get anomaly summary statistics
// @access  Private
router.get('/summary', auth, async (req, res) => {
  try {
    // Get count of anomalies by status
    const statusCounts = await Anomaly.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    // Get count of anomalies by type
    const typeCounts = await Anomaly.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);
    
    // Get count of anomalies by severity level
    const severityCounts = await Anomaly.aggregate([
      { $group: { _id: '$severityLevel', count: { $sum: 1 } } }
    ]);
    
    // Get anomalies by date (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const dailyCounts = await Anomaly.aggregate([
      { 
        $match: { 
          timestamp: { $gte: sevenDaysAgo } 
        } 
      },
      {
        $group: {
          _id: { 
            $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } 
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    return res.json({
      statusCounts,
      typeCounts,
      severityCounts,
      dailyCounts
    });
  } catch (err) {
    console.error('Error generating summary report:', err);
    return res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/reporting/camera/:cameraId
// @desc    Get anomalies for a specific camera
// @access  Private
router.get('/camera/:cameraId', auth, async (req, res) => {
  try {
    const anomalies = await Anomaly.find({ 
      cameraId: req.params.cameraId 
    }).sort({ timestamp: -1 });
    
    return res.json(anomalies);
  } catch (err) {
    console.error('Error generating camera report:', err);
    return res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/reporting/export
// @desc    Export anomalies to CSV format
// @access  Private (Admin only)
router.get('/export', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to export data' });
    }
    
    // Get query parameters for filtering
    const { startDate, endDate, type, status } = req.query;
    
    // Build filter
    const filter = {};
    
    if (startDate && endDate) {
      filter.timestamp = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    
    if (type) filter.type = type;
    if (status) filter.status = status;
    
    // Get anomalies
    const anomalies = await Anomaly.find(filter).sort({ timestamp: -1 });
    
    // Return as JSON for now (in a real app we'd format as CSV)
    return res.json(anomalies);
  } catch (err) {
    console.error('Error exporting data:', err);
    return res.status(500).json({ msg: 'Server error' });
  }
});

// Get time-based trend data
router.get('/trends', auth, async (req, res) => {
  try {
    const { period = 'daily', startDate, endDate } = req.query;
    let dateFilter = {};
    
    if (startDate || endDate) {
      dateFilter.timestamp = {};
      if (startDate) dateFilter.timestamp.$gte = new Date(startDate);
      if (endDate) dateFilter.timestamp.$lte = new Date(endDate);
    }
    
    let groupBy = {};
    
    // Set up time period grouping
    if (period === 'hourly') {
      groupBy = {
        year: { $year: '$timestamp' },
        month: { $month: '$timestamp' },
        day: { $dayOfMonth: '$timestamp' },
        hour: { $hour: '$timestamp' }
      };
    } else if (period === 'daily') {
      groupBy = {
        year: { $year: '$timestamp' },
        month: { $month: '$timestamp' },
        day: { $dayOfMonth: '$timestamp' }
      };
    } else if (period === 'weekly') {
      groupBy = {
        year: { $year: '$timestamp' },
        week: { $week: '$timestamp' }
      };
    } else if (period === 'monthly') {
      groupBy = {
        year: { $year: '$timestamp' },
        month: { $month: '$timestamp' }
      };
    }
    
    const trends = await Anomaly.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: groupBy,
          count: { $sum: 1 },
          avgConfidence: { $avg: '$confidence' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1 } }
    ]);
    
    res.json({
      period,
      trends: trends.map(item => {
        // Format the date based on the period
        let formattedDate = '';
        if (period === 'hourly') {
          formattedDate = `${item._id.year}-${item._id.month.toString().padStart(2, '0')}-${item._id.day.toString().padStart(2, '0')} ${item._id.hour.toString().padStart(2, '0')}:00`;
        } else if (period === 'daily') {
          formattedDate = `${item._id.year}-${item._id.month.toString().padStart(2, '0')}-${item._id.day.toString().padStart(2, '0')}`;
        } else if (period === 'weekly') {
          formattedDate = `${item._id.year}-W${item._id.week.toString().padStart(2, '0')}`;
        } else if (period === 'monthly') {
          formattedDate = `${item._id.year}-${item._id.month.toString().padStart(2, '0')}`;
        }
        
        return {
          period: formattedDate,
          count: item.count,
          avgConfidence: item.avgConfidence
        };
      })
    });
  } catch (error) {
    console.error('Error generating trend report:', error);
    res.status(500).json({ error: 'Server error generating trend report' });
  }
});

// Export anomaly data for reporting
router.get('/export-data', auth, async (req, res) => {
  try {
    const { 
      format = 'json', 
      startDate, 
      endDate, 
      cameraId, 
      severityLevel,
      type 
    } = req.query;
    
    // Build query
    const query = {};
    
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }
    
    if (cameraId) {
      query.cameraId = cameraId;
    }
    
    if (severityLevel) {
      query.severityLevel = severityLevel;
    }
    
    if (type) {
      query.type = type;
    }
    
    // Fetch anomalies
    const anomalies = await Anomaly.find(query)
      .sort({ timestamp: -1 })
      .populate('cameraId', 'name location')
      .populate('acknowledgment.acknowledgedBy', 'username email');
    
    // Format based on requested output
    if (format === 'csv') {
      // Simple CSV conversion
      const fields = [
        'ID', 'Type', 'Severity', 'Camera', 'Location', 
        'Timestamp', 'Status', 'Acknowledged By', 'Resolved'
      ];
      
      let csv = fields.join(',') + '\n';
      
      anomalies.forEach(anomaly => {
        const row = [
          anomaly._id,
          anomaly.type,
          anomaly.severityLevel,
          anomaly.cameraId ? anomaly.cameraId.name : 'Unknown',
          anomaly.location,
          anomaly.timestamp,
          anomaly.status,
          anomaly.acknowledgment && anomaly.acknowledgment.acknowledgedBy ? 
            anomaly.acknowledgment.acknowledgedBy.username : 'None',
          anomaly.resolution && anomaly.resolution.resolved ? 'Yes' : 'No'
        ];
        
        csv += row.map(field => `"${field}"`).join(',') + '\n';
      });
      
      res.header('Content-Type', 'text/csv');
      res.attachment('anomaly_report.csv');
      return res.send(csv);
    }
    
    // Default to JSON
    res.json({ anomalies });
  } catch (error) {
    console.error('Error exporting anomaly data:', error);
    res.status(500).json({ error: 'Server error exporting anomaly data' });
  }
});

module.exports = router; 