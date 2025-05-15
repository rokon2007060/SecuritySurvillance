const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');
const mongoose = require('mongoose');

// Authentication middleware for admin-only routes
const adminAuth = async (req, res, next) => {
  try {
    // Check for token
    const token = req.header('x-auth-token');
    if (!token) {
      return res.status(401).json({ msg: 'No token, authorization denied' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'defaultsecret');
    
    // Get user from token
    const user = await User.findById(decoded.user.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Check if admin
    if (user.role !== 'admin') {
      return res.status(403).json({ msg: 'Access denied. Admin privileges required.' });
    }
    
    // Add user to request
    req.user = user;
    next();
  } catch (err) {
    console.error('Admin auth error:', err.message);
    res.status(401).json({ msg: 'Token is not valid' });
  }
};

// Middleware to check if user is admin
const isAdmin = async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ msg: 'Access denied. Admin privileges required.' });
  }
  next();
};

// Admin: User Management -----------------------------------------------

// Get all users
router.get('/users', adminAuth, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    console.error('Error fetching users:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Create new user
router.post('/users', adminAuth, async (req, res) => {
  try {
    const { username, email, password, role, firstName, lastName, phone, notifications } = req.body;
    
    // Check if user already exists
    let user = await User.findOne({ $or: [{ email }, { username }] });
    if (user) {
      return res.status(400).json({ msg: 'User already exists' });
    }
    
    // Create user
    user = new User({
      username,
      email,
      password,
      role,
      firstName,
      lastName,
      phone,
      notifications
    });
    
    await user.save();
    
    res.json({ 
      msg: 'User created successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Error creating user:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update user
router.put('/users/:id', adminAuth, async (req, res) => {
  try {
    const { role, status, firstName, lastName, phone, notifications, preferences } = req.body;
    
    // Find user
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Update fields
    if (role) user.role = role;
    if (status) user.status = status;
    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (phone) user.phone = phone;
    if (notifications) user.notifications = notifications;
    if (preferences) user.preferences = preferences;
    
    await user.save();
    
    res.json({ 
      msg: 'User updated successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Error updating user:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Delete user
router.delete('/users/:id', adminAuth, async (req, res) => {
  try {
    // Find user
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Don't allow deleting the last admin
    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({ msg: 'Cannot delete the last admin user' });
      }
    }
    
    await User.findByIdAndDelete(req.params.id);
    
    res.json({ msg: 'User deleted successfully' });
  } catch (err) {
    console.error('Error deleting user:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Admin: Camera Assignments -----------------------------------------------

// Get all camera assignments
router.get('/camera-assignments', adminAuth, async (req, res) => {
  try {
    const users = await User.find({ 'cameraAssignments.0': { $exists: true } })
      .select('username email role cameraAssignments')
      .populate('cameraAssignments.camera', 'name location status');
    
    res.json(users);
  } catch (err) {
    console.error('Error fetching camera assignments:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Assign camera to user
router.post('/camera-assignments', adminAuth, async (req, res) => {
  try {
    const { userId, cameraId, accessLevel } = req.body;
    
    // Validate input
    if (!userId || !cameraId) {
      return res.status(400).json({ msg: 'User ID and Camera ID are required' });
    }
    
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Check if camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    // Check if assignment already exists
    const existingAssignment = user.cameraAssignments.find(
      ca => ca.camera.toString() === cameraId
    );
    
    if (existingAssignment) {
      // Update access level if provided
      if (accessLevel) {
        existingAssignment.accessLevel = accessLevel;
      }
    } else {
      // Add new assignment
      user.cameraAssignments.push({
        camera: cameraId,
        accessLevel: accessLevel || 'view'
      });
    }
    
    await user.save();
    
    res.json({ 
      msg: 'Camera assigned successfully',
      assignment: {
        userId: user._id,
        username: user.username,
        cameraId: camera._id,
        cameraName: camera.name,
        accessLevel: accessLevel || 'view'
      }
    });
  } catch (err) {
    console.error('Error assigning camera:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Remove camera assignment
router.delete('/camera-assignments/:userId/:cameraId', adminAuth, async (req, res) => {
  try {
    const { userId, cameraId } = req.params;
    
    // Find user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Remove camera assignment
    user.cameraAssignments = user.cameraAssignments.filter(
      ca => ca.camera.toString() !== cameraId
    );
    
    await user.save();
    
    res.json({ msg: 'Camera assignment removed successfully' });
  } catch (err) {
    console.error('Error removing camera assignment:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Admin: Alert Configuration -----------------------------------------------

// Get alert configuration
router.get('/alert-config', adminAuth, async (req, res) => {
  try {
    // This would typically come from a settings collection
    // For now we'll return default values
    res.json({
      alertThresholds: {
        violence: 0.6,
        unauthorized_access: 0.7,
        suspicious_behavior: 0.65,
        loitering: 0.6,
        distress: 0.7
      },
      notificationSettings: {
        enableEmail: true,
        enableSMS: true,
        enablePush: true,
        adminAlwaysNotified: true,
      },
      escalation: {
        autoEscalateHighSeverity: true,
        escalationDelay: 300, // 5 minutes in seconds
        maxEscalationLevel: 3
      }
    });
  } catch (err) {
    console.error('Error fetching alert config:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update alert thresholds
router.put('/alert-thresholds', adminAuth, async (req, res) => {
  try {
    const { violence, unauthorized_access, suspicious_behavior, loitering, distress } = req.body;
    
    // This would typically update a settings collection
    // For now we'll just return the updated values
    res.json({
      msg: 'Alert thresholds updated successfully',
      thresholds: {
        violence: violence || 0.6,
        unauthorized_access: unauthorized_access || 0.7,
        suspicious_behavior: suspicious_behavior || 0.65,
        loitering: loitering || 0.6,
        distress: distress || 0.7
      }
    });
  } catch (err) {
    console.error('Error updating alert thresholds:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Admin: System Statistics -----------------------------------------------

// Get system statistics
router.get('/statistics', adminAuth, async (req, res) => {
  try {
    // Get counts of various entities
    const userCount = await User.countDocuments();
    const cameraCount = await Camera.countDocuments();
    const anomalyCount = await Anomaly.countDocuments();
    
    // Get anomaly stats
    const anomalyStats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          avgConfidence: { $avg: '$confidence' }
        }
      }
    ]);
    
    // Get camera stats
    const cameraStats = await Camera.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Get notification stats
    const notificationStats = await Notification.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          sentCount: { $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] } },
          failedCount: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
        }
      }
    ]);
    
    res.json({
      counts: {
        users: userCount,
        cameras: cameraCount,
        anomalies: anomalyCount
      },
      anomalyStats,
      cameraStats,
      notificationStats
    });
  } catch (err) {
    console.error('Error fetching system statistics:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get system dashboard stats
router.get('/dashboard', auth, async (req, res) => {
  try {
    // Get counts by collection
    const [userCount, cameraCount, anomalyCount, activeUsers] = await Promise.all([
      User.countDocuments({ status: 'active' }),
      Camera.countDocuments({ status: 'active' }),
      Anomaly.countDocuments(),
      User.find({ status: 'active' }).select('email username role lastLogin')
    ]);

    // Get anomaly stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);

    // Get anomaly counts for various time periods
    const [
      anomaliesToday,
      anomaliesYesterday,
      anomaliesThisWeek,
      anomaliesByType,
      anomaliesBySeverity,
      anomaliesByStatus,
      recentAnomalies
    ] = await Promise.all([
      Anomaly.countDocuments({ timestamp: { $gte: today } }),
      Anomaly.countDocuments({ timestamp: { $gte: yesterday, $lt: today } }),
      Anomaly.countDocuments({ timestamp: { $gte: lastWeek } }),
      Anomaly.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Anomaly.aggregate([
        { $group: { _id: '$severityLevel', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Anomaly.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Anomaly.find()
        .sort({ timestamp: -1 })
        .limit(5)
        .populate('cameraId', 'name location')
    ]);

    // Get camera stats including anomaly counts per camera
    const cameraStats = await Camera.aggregate([
      { $match: { status: 'active' } },
      {
        $lookup: {
          from: 'anomalies',
          localField: '_id',
          foreignField: 'cameraId',
          as: 'anomalies'
        }
      },
      {
        $project: {
          _id: 1,
          name: 1,
          location: 1,
          type: 1,
          status: 1,
          lastActive: 1,
          anomalyCount: { $size: '$anomalies' },
          recentAnomalies: {
            $filter: {
              input: '$anomalies',
              as: 'anomaly',
              cond: { $gte: ['$$anomaly.timestamp', lastWeek] }
            }
          }
        }
      },
      {
        $addFields: {
          recentAnomalyCount: { $size: '$recentAnomalies' }
        }
      },
      {
        $project: {
          anomalies: 0,
          recentAnomalies: 0
        }
      },
      { $sort: { recentAnomalyCount: -1 } }
    ]);

    res.json({
      users: {
        total: userCount,
        active: activeUsers.length,
        inactive: userCount - activeUsers.length,
        recentlyActive: activeUsers.filter(
          u => u.lastLogin && (new Date() - new Date(u.lastLogin)) < 86400000 // 24 hours
        ).length
      },
      cameras: {
        total: cameraCount,
        active: cameraCount,
        stats: cameraStats
      },
      anomalies: {
        total: anomalyCount,
        today: anomaliesToday,
        yesterday: anomaliesYesterday,
        thisWeek: anomaliesThisWeek,
        byType: anomaliesByType,
        bySeverity: anomaliesBySeverity,
        byStatus: anomaliesByStatus,
        recent: recentAnomalies
      }
    });
  } catch (err) {
    console.error('Error fetching admin dashboard data:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get active user sessions (for real-time monitoring)
router.get('/active-sessions', auth, async (req, res) => {
  try {
    // Get users who were active in the last 30 minutes
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    
    const activeSessions = await User.find({
      lastLogin: { $gte: thirtyMinutesAgo }
    })
    .select('username email role lastLogin loginHistory')
    .sort({ lastLogin: -1 });
    
    res.json({ activeSessions });
  } catch (err) {
    console.error('Error fetching active sessions:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get anomaly heatmap data
router.get('/heatmap', auth, async (req, res) => {
  try {
    const { timeframe = '24h' } = req.query;
    
    // Calculate start time based on timeframe
    const now = new Date();
    let startTime;
    
    switch (timeframe) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '6h':
        startTime = new Date(now.getTime() - 6 * 60 * 60 * 1000);
        break;
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
    
    // Get anomaly data for heatmap
    const heatmapData = await Anomaly.aggregate([
      {
        $match: {
          timestamp: { $gte: startTime }
        }
      },
      {
        $lookup: {
          from: 'cameras',
          localField: 'cameraId',
          foreignField: '_id',
          as: 'camera'
        }
      },
      {
        $unwind: {
          path: '$camera',
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $group: {
          _id: {
            cameraId: '$cameraId',
            location: '$location'
          },
          count: { $sum: 1 },
          cameraName: { $first: '$camera.name' },
          locationName: { $first: '$location' },
          severities: {
            $push: '$severityLevel'
          },
          types: {
            $push: '$type'
          },
          latestTimestamp: { $max: '$timestamp' }
        }
      },
      {
        $project: {
          _id: 0,
          cameraId: '$_id.cameraId',
          location: '$_id.location',
          count: 1,
          cameraName: 1,
          locationName: 1,
          severities: 1,
          types: 1,
          latestTimestamp: 1,
          weight: {
            $cond: [
              { $in: ['high', '$severities'] },
              3,
              {
                $cond: [
                  { $in: ['medium', '$severities'] },
                  2,
                  1
                ]
              }
            ]
          }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);
    
    res.json({ heatmapData });
  } catch (err) {
    console.error('Error fetching heatmap data:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Assign cameras to users
router.post('/assign-cameras', auth, async (req, res) => {
  try {
    const { userId, cameraAssignments } = req.body;
    
    if (!userId || !cameraAssignments || !Array.isArray(cameraAssignments)) {
      return res.status(400).json({ msg: 'Invalid input data' });
    }
    
    // Validate user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Validate cameras
    for (const assignment of cameraAssignments) {
      const camera = await Camera.findById(assignment.camera);
      if (!camera) {
        return res.status(404).json({ msg: `Camera with ID ${assignment.camera} not found` });
      }
    }
    
    // Update user with new camera assignments
    user.cameraAssignments = cameraAssignments;
    await user.save();
    
    res.json({ 
      msg: 'Camera assignments updated successfully',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        cameraAssignments: user.cameraAssignments
      }
    });
  } catch (err) {
    console.error('Error assigning cameras to user:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Adjust camera detection settings
router.put('/camera-settings/:id', auth, async (req, res) => {
  try {
    const { detectionSensitivity, motionDetection, schedules, zones } = req.body;
    
    // Find camera
    const camera = await Camera.findById(req.params.id);
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    // Update settings
    if (typeof detectionSensitivity === 'number') {
      camera.settings.detectionSensitivity = Math.max(0, Math.min(1, detectionSensitivity));
    }
    
    if (motionDetection) {
      camera.settings.motionDetection = motionDetection;
    }
    
    if (schedules) {
      camera.settings.schedules = schedules;
    }
    
    if (zones) {
      camera.zones = zones;
    }
    
    await camera.save();
    
    res.json({ 
      msg: 'Camera settings updated successfully',
      camera
    });
  } catch (err) {
    console.error('Error updating camera settings:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get system logs
router.get('/system-logs', auth, async (req, res) => {
  try {
    const { type = 'all', limit = 100, skip = 0 } = req.query;
    
    // Determine which logs to fetch based on type
    let logs = [];
    
    if (type === 'all' || type === 'anomaly') {
      const AnomalyLog = require('../models/AnomalyLog');
      const anomalyLogs = await AnomalyLog.find()
        .sort({ timestamp: -1 })
        .limit(parseInt(limit))
        .skip(parseInt(skip))
        .populate('userId', 'username email role')
        .populate('anomalyId', 'type severityLevel');
      
      logs = [...logs, ...anomalyLogs.map(log => ({
        ...log.toObject(),
        logType: 'anomaly'
      }))];
    }
    
    // Sort combined logs by timestamp
    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    // If limit is specified, truncate the combined logs
    if (limit) {
      logs = logs.slice(0, parseInt(limit));
    }
    
    res.json({ logs });
  } catch (err) {
    console.error('Error fetching system logs:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Export anomaly data for reporting
router.get('/export-anomalies', auth, async (req, res) => {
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
  } catch (err) {
    console.error('Error exporting anomaly data:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 