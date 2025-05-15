const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const auth = require('../middleware/auth');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');
const User = require('../models/User');

// Get dashboard statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    // Get cameras accessible to the user
    let cameras;
    if (user.role === 'admin') {
      cameras = await Camera.find();
    } else {
      cameras = await user.getAssignedCameras();
    }
    
    // Calculate active cameras
    const activeCameras = cameras.filter(camera => camera.isOnline()).length;
    
    // Get anomalies from the last 24 hours
    const past24Hours = new Date();
    past24Hours.setHours(past24Hours.getHours() - 24);
    
    let recentAnomalies;
    if (user.role === 'admin') {
      recentAnomalies = await Anomaly.find({
        timestamp: { $gte: past24Hours }
      }).sort({ timestamp: 1 });
    } else {
      const cameraIds = cameras.map(c => c._id);
      recentAnomalies = await Anomaly.find({
        cameraId: { $in: cameraIds },
        timestamp: { $gte: past24Hours }
      }).sort({ timestamp: 1 });
    }

    // Group anomalies by hour for the chart data
    const hourlyData = [];
    const hourBuckets = {};
    
    recentAnomalies.forEach(anomaly => {
      const hourTimestamp = new Date(anomaly.timestamp);
      hourTimestamp.setMinutes(0, 0, 0); // Round to the hour
      
      const hourKey = hourTimestamp.toISOString();
      if (!hourBuckets[hourKey]) {
        hourBuckets[hourKey] = {
          timestamp: hourKey,
          count: 0
        };
      }
      
      hourBuckets[hourKey].count++;
    });
    
    // Convert to array and sort by timestamp
    Object.values(hourBuckets).forEach(item => {
      hourlyData.push(item);
    });
    
    hourlyData.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    // Get total anomaly count
    let totalAnomalies;
    if (user.role === 'admin') {
      totalAnomalies = await Anomaly.countDocuments();
    } else {
      const cameraIds = cameras.map(c => c._id);
      totalAnomalies = await Anomaly.countDocuments({
        cameraId: { $in: cameraIds }
      });
    }
    
    // Get active alerts (unresolved anomalies that need attention)
    let activeAlerts;
    if (user.role === 'admin') {
      activeAlerts = await Anomaly.find({
        status: { $in: ['new', 'acknowledged'] }
      }).countDocuments();
    } else {
      const cameraIds = cameras.map(c => c._id);
      activeAlerts = await Anomaly.find({
        cameraId: { $in: cameraIds },
        status: { $in: ['new', 'acknowledged'] }
      }).countDocuments();
    }
    
    res.json({
      totalCameras: cameras.length,
      activeCameras,
      totalAnomalies,
      activeAlerts,
      recentAnomalies: hourlyData
    });
  } catch (err) {
    console.error('Error fetching dashboard stats:', err.message);
    res.status(500).send('Server error');
  }
});

// Get weekly anomalies data
router.get('/anomalies/weekly', auth, dashboardController.getWeeklyAnomalies);

// Get anomaly statistics by type
router.get('/anomalies/types', auth, dashboardController.getAnomalyTypeStats);

// @route   GET api/dashboard/alerts
// @desc    Get active alerts for dashboard
// @access  Private
router.get('/alerts', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    // Get cameras accessible to the user
    let cameras;
    if (user.role === 'admin') {
      cameras = await Camera.find();
    } else {
      cameras = await user.getAssignedCameras();
    }
    
    const cameraIds = cameras.map(c => c._id);
    
    // Get active alerts
    const alerts = await Anomaly.find({
      cameraId: { $in: cameraIds },
      status: { $in: ['new', 'acknowledged'] }
    })
    .sort({ timestamp: -1 })
    .limit(20)
    .populate('cameraId', 'name location');
    
    res.json(alerts);
  } catch (err) {
    console.error('Error fetching dashboard alerts:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/dashboard/summary
// @desc    Get system summary stats for admin dashboard
// @access  Private (Admin only)
router.get('/summary', auth, async (req, res) => {
  try {
    // Check if user is admin
    const user = await User.findById(req.user.id);
    if (user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to access admin dashboard' });
    }
    
    // Get overall system stats
    const totalCameras = await Camera.countDocuments();
    const totalAnomalies = await Anomaly.countDocuments();
    const totalUsers = await User.countDocuments();
    const activeCameras = await Camera.countDocuments({ status: 'active' });
    
    // Get anomalies by type
    const anomaliesByType = await Anomaly.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);
    
    // Get anomalies by camera
    const anomaliesByCamera = await Anomaly.aggregate([
      { $group: { _id: '$cameraId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);
    
    // Get camera details for the top cameras
    const cameraIds = anomaliesByCamera.map(item => item._id);
    const topCameras = await Camera.find({
      _id: { $in: cameraIds }
    }, {
      name: 1, location: 1
    });
    
    // Merge camera details with anomaly counts
    const detailedAnomaliesByCamera = anomaliesByCamera.map(item => {
      const camera = topCameras.find(c => c._id.toString() === item._id.toString());
      return {
        cameraId: item._id,
        count: item.count,
        name: camera?.name || 'Unknown',
        location: camera?.location || 'Unknown'
      };
    });
    
    res.json({
      totalCameras,
      activeCameras,
      totalAnomalies,
      totalUsers,
      anomaliesByType,
      anomaliesByCamera: detailedAnomaliesByCamera
    });
  } catch (err) {
    console.error('Error fetching admin dashboard summary:', err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router; 