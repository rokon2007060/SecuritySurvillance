const express = require('express');
const router = express.Router();
const ActivityLogger = require('../services/activity_logger');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');

// Apply authentication to all routes
router.use(auth);

/**
 * @route   GET /api/activity/logs
 * @desc    Get activity logs with filtering
 * @access  Private (Admin only)
 */
router.get('/logs', roleAuth('admin'), async (req, res) => {
  try {
    const {
      userId,
      username,
      action,
      resourceType,
      resourceId,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 50,
      sortField = 'timestamp',
      sortOrder = -1
    } = req.query;

    // Build filters
    const filters = {};
    if (userId) filters.userId = userId;
    if (username) filters.username = username;
    if (action) filters.action = action;
    if (resourceType) filters.resourceType = resourceType;
    if (resourceId) filters.resourceId = resourceId;
    if (status) filters.status = status;
    if (startDate) filters.startDate = startDate;
    if (endDate) filters.endDate = endDate;

    // Calculate skip for pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get logs
    const { logs, total } = await ActivityLogger.getLogs(
      filters,
      parseInt(limit),
      skip,
      sortField,
      parseInt(sortOrder)
    );

    res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Error fetching activity logs:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/activity/logs/:id
 * @desc    Get a single activity log by ID
 * @access  Private (Admin only)
 */
router.get('/logs/:id', roleAuth('admin'), async (req, res) => {
  try {
    const ActivityLog = require('../models/ActivityLog');
    const log = await ActivityLog.findById(req.params.id).populate('user', 'username firstName lastName');

    if (!log) {
      return res.status(404).json({ success: false, message: 'Log not found' });
    }

    res.json({
      success: true,
      data: log
    });
  } catch (err) {
    console.error('Error fetching activity log:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Log not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/activity/statistics
 * @desc    Get activity statistics
 * @access  Private (Admin only)
 */
router.get('/statistics', roleAuth('admin'), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await ActivityLogger.getStatistics(startDate, endDate);

    res.json({
      success: true,
      data: stats
    });
  } catch (err) {
    console.error('Error fetching activity statistics:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/activity/user/:userId
 * @desc    Get activity logs for a specific user
 * @access  Private (Admin only)
 */
router.get('/user/:userId', roleAuth('admin'), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sortField = 'timestamp',
      sortOrder = -1
    } = req.query;

    // Calculate skip for pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get logs for user
    const { logs, total } = await ActivityLogger.getLogs(
      { userId: req.params.userId },
      parseInt(limit),
      skip,
      sortField,
      parseInt(sortOrder)
    );

    res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Error fetching user activity logs:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/activity/resource/:type/:id
 * @desc    Get activity logs for a specific resource
 * @access  Private (Admin or resource owner)
 */
router.get('/resource/:type/:id', roleAuth(['admin', 'security_officer']), async (req, res) => {
  try {
    const { type, id } = req.params;
    const {
      page = 1,
      limit = 20,
      sortField = 'timestamp',
      sortOrder = -1
    } = req.query;

    // Calculate skip for pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get logs for resource
    const { logs, total } = await ActivityLogger.getLogs(
      {
        resourceType: type,
        resourceId: id
      },
      parseInt(limit),
      skip,
      sortField,
      parseInt(sortOrder)
    );

    res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Error fetching resource activity logs:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   POST /api/activity/log
 * @desc    Manually log an activity (for client-side events)
 * @access  Private (Any authenticated user)
 */
router.post('/log', async (req, res) => {
  try {
    const {
      action,
      resourceType,
      resourceId,
      resourceName,
      description,
      details,
      status
    } = req.body;

    // Validate required fields
    if (!action || !resourceType) {
      return res.status(400).json({
        success: false,
        message: 'Action and resource type are required'
      });
    }

    // Log activity
    const log = await ActivityLogger.log({
      userId: req.user.id,
      username: req.user.username,
      action,
      resourceType,
      resourceId,
      resourceName,
      description,
      details,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: status || 'success'
    });

    res.json({
      success: true,
      data: log,
      message: 'Activity logged successfully'
    });
  } catch (err) {
    console.error('Error logging activity:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router; 