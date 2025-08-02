const Anomaly = require('../models/Anomaly');
const User = require('../models/User');
const AnomalyLog = require('../models/AnomalyLog');
const NotificationService = require('../services/notification_service');
const mongoose = require('mongoose');

// Get all anomalies with filtering options
exports.getAnomalies = async (req, res) => {
  try {
    const {
      cameraId,
      startDate,
      endDate,
      type,
      status,
      severityLevel,
      limit = 50,
      skip = 0,
      sort = '-timestamp'
    } = req.query;

    // Build filter query
    const query = {};

    // Filter by camera
    if (cameraId) {
      query.cameraId = cameraId;
    }

    // Filter by date range
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    // Filter by type
    if (type) {
      query.type = type;
    }

    // Filter by status
    if (status) {
      query.status = status;
    }

    // FIXED: Filter by severity (not severityLevel since that's a virtual field)
    if (severityLevel) {
      query.severity = severityLevel;
    }

    // For non-admin users, limit to assigned cameras
    if (req.user.role !== 'admin') {
      // Get cameras the user has access to
      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }

      const assignedCameras = await user.getAssignedCameras();
      const cameraIds = assignedCameras.map(c => c._id);

      if (cameraIds.length === 0) {
        return res.json({ anomalies: [], total: 0 });
      }

      query.cameraId = { $in: cameraIds };
    }

    // Count total results matching the query
    const total = await Anomaly.countDocuments(query);

    // CRITICAL FIX: Execute query with proper population for frontend compatibility
    const anomalies = await Anomaly.find(query)
      .sort(sort)
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .populate('cameraId', 'name location') // This enables the cameraName virtual field
      .populate('acknowledgements.userId', 'username email role')
      .populate('resolution.resolvedBy', 'username email role')
      .lean(); // Use lean for better performance

    // Transform the data to ensure frontend compatibility
    const transformedAnomalies = anomalies.map(anomaly => {
      // Create a new object with all required fields
      const transformed = {
        ...anomaly,
        // Map virtual fields manually since lean() doesn't include virtuals
        severityLevel: anomaly.severity,
        createdAt: anomaly.timestamp,
        frameData: anomaly.snapshot ? anomaly.snapshot.imageUrl : null,
        cameraName: anomaly.cameraId ? anomaly.cameraId.name : 'Unknown Camera',
        eventType: anomaly.type,
        // Flatten location if it exists
        location: anomaly.location ? 
          (anomaly.location.description || 'Unknown Location') : 
          (anomaly.cameraId && anomaly.cameraId.location ? anomaly.cameraId.location : 'Unknown Location')
      };
      
      return transformed;
    });

    // Return data in the format expected by frontend
    res.json(transformedAnomalies); // Return array directly for compatibility with most frontend code
  } catch (err) {
    console.error('Error fetching anomalies:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Get a single anomaly by ID
exports.getAnomalyById = async (req, res) => {
  try {
    const anomaly = await Anomaly.findById(req.params.id)
      .populate('cameraId', 'name location zones')
      .populate('zoneId', 'name description')
      .populate('acknowledgment.acknowledgedBy', 'username email role')
      .populate('reviewedBy', 'username email role')
      .populate('resolution.resolvedBy', 'username email role')
      .populate('notifiedUsers.user', 'username email role');

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    // Check if user has access to this camera
    if (req.user.role !== 'admin') {
      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }

      const assignedCameras = await user.getAssignedCameras();
      const cameraIds = assignedCameras.map(c => c._id.toString());

      if (!cameraIds.includes(anomaly.cameraId._id.toString())) {
        return res.status(403).json({ msg: 'Not authorized to view this anomaly' });
      }
    }

    // Get related anomalies
    let relatedAnomalies = [];
    if (anomaly.relatedAnomalies && anomaly.relatedAnomalies.length > 0) {
      relatedAnomalies = await Anomaly.find({
        _id: { $in: anomaly.relatedAnomalies }
      }).select('type timestamp cameraName location severityLevel');
    } else {
      // Find nearby anomalies if not already linked
      relatedAnomalies = await Anomaly.findNearbyAnomalies(anomaly._id, 5);
    }

    // Get escalation history
    const escalationHistory = await anomaly.getEscalationHistory();

    res.json({ 
      anomaly, 
      relatedAnomalies,
      escalationHistory 
    });
  } catch (err) {
    console.error('Error fetching anomaly:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Acknowledge an anomaly
exports.acknowledgeAnomaly = async (req, res) => {
  try {
    const { feedback, notes } = req.body;
    const anomaly = await Anomaly.findById(req.params.id);

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    // Check if anomaly is already acknowledged
    if (anomaly.acknowledgment && anomaly.acknowledgment.acknowledged) {
      return res.status(400).json({ msg: 'Anomaly already acknowledged' });
    }

    // Update the anomaly status
    anomaly.status = 'acknowledged';
    anomaly.acknowledgment = {
      acknowledged: true,
      acknowledgedBy: req.user.id,
      acknowledgedAt: new Date(),
      feedback: feedback || 'true_positive',
      notes: notes || ''
    };

    await anomaly.save();

    // Log the acknowledgment
    const log = new AnomalyLog({
      anomalyId: anomaly._id,
      userId: req.user.id,
      action: 'acknowledge',
      details: {
        feedback,
        notes
      },
      previousState: { status: 'new' },
      newState: { status: 'acknowledged' },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await log.save();

    // If feedback is 'escalate', automatically escalate the anomaly
    if (feedback === 'escalate') {
      return exports.escalateAnomaly(req, res);
    }

    res.json({ 
      msg: 'Anomaly acknowledged successfully',
      anomaly 
    });
  } catch (err) {
    console.error('Error acknowledging anomaly:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Escalate an anomaly
exports.escalateAnomaly = async (req, res) => {
  try {
    const { reason, urgency = 'normal' } = req.body;
    const anomaly = await Anomaly.findById(req.params.id);

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    // Get the current escalation level
    const currentLevel = anomaly.escalation ? anomaly.escalation.level : 0;
    const newLevel = currentLevel + 1;

    if (newLevel > 3) {
      return res.status(400).json({ msg: 'Anomaly already at maximum escalation level' });
    }

    // Update the anomaly status and escalation info
    anomaly.status = 'escalated';
    anomaly.escalation = {
      level: newLevel,
      escalatedAt: new Date(),
      escalatedBy: req.user.id,
      reason: reason || 'Manual escalation',
      urgency: urgency
    };

    await anomaly.save();

    // Log the escalation
    const log = new AnomalyLog({
      anomalyId: anomaly._id,
      userId: req.user.id,
      action: 'escalate',
      details: {
        reason,
        urgency,
        newLevel
      },
      previousState: { 
        status: anomaly.status,
        escalationLevel: currentLevel 
      },
      newState: { 
        status: 'escalated',
        escalationLevel: newLevel 
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await log.save();

    // Find users to notify based on escalation level
    let usersToNotify = [];

    if (newLevel === 1) {
      // Notify camera owners and security officers
      usersToNotify = await User.find({
        role: { $in: ['security_officer', 'operator'] },
        'cameraAssignments.camera': anomaly.cameraId,
        status: 'active'
      });
    } else if (newLevel === 2) {
      // Notify senior security officers and gatekeepers
      usersToNotify = await User.find({
        $or: [
          { role: 'security_officer', escalationLevel: { $gte: 2 } },
          { role: 'gatekeeper' }
        ],
        status: 'active'
      });
    } else if (newLevel === 3) {
      // Notify administrators
      usersToNotify = await User.find({
        role: 'admin',
        status: 'active'
      });
    }

    // Send notifications to all users
    const notificationPromises = usersToNotify.map(user => {
      return NotificationService.sendEscalationAlert(anomaly, user, newLevel, urgency);
    });

    await Promise.all(notificationPromises);

    res.json({ 
      msg: 'Anomaly escalated successfully',
      anomaly,
      notifiedUsers: usersToNotify.length
    });
  } catch (err) {
    console.error('Error escalating anomaly:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Mark an anomaly as resolved
exports.resolveAnomaly = async (req, res) => {
  try {
    const { actionTaken, outcome, notes } = req.body;
    const anomaly = await Anomaly.findById(req.params.id);

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    // Update the anomaly status
    anomaly.status = 'resolved';
    anomaly.resolution = {
      resolved: true,
      resolvedBy: req.user.id,
      resolvedAt: new Date(),
      actionTaken: actionTaken || '',
      outcome: outcome || ''
    };

    if (notes) {
      anomaly.notes = notes;
    }

    await anomaly.save();

    // Log the resolution
    const log = new AnomalyLog({
      anomalyId: anomaly._id,
      userId: req.user.id,
      action: 'resolve',
      details: {
        actionTaken,
        outcome,
        notes
      },
      previousState: { status: anomaly.status },
      newState: { status: 'resolved' },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await log.save();

    res.json({ 
      msg: 'Anomaly resolved successfully',
      anomaly 
    });
  } catch (err) {
    console.error('Error resolving anomaly:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Mark an anomaly as false positive
exports.markFalsePositive = async (req, res) => {
  try {
    const { feedback, suggestedType, suggestedSeverity, notes } = req.body;
    const anomaly = await Anomaly.findById(req.params.id);

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    // Update the anomaly status
    anomaly.status = 'false_alarm';
    anomaly.mlFeedback = {
      isValidDetection: false,
      correctType: !suggestedType || suggestedType === anomaly.type,
      correctSeverity: !suggestedSeverity || suggestedSeverity === anomaly.severityLevel,
      suggestedCorrectType: suggestedType || anomaly.type,
      suggestedCorrectSeverity: suggestedSeverity || anomaly.severityLevel,
      submittedBy: req.user.id,
      submittedAt: new Date()
    };

    if (notes) {
      anomaly.notes = notes;
    }

    await anomaly.save();

    // Log the false positive report
    const log = new AnomalyLog({
      anomalyId: anomaly._id,
      userId: req.user.id,
      action: 'mark_false_positive',
      details: {
        feedback,
        suggestedType,
        suggestedSeverity,
        notes
      },
      previousState: { status: anomaly.status },
      newState: { status: 'false_alarm' },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await log.save();

    res.json({ 
      msg: 'Anomaly marked as false positive',
      anomaly 
    });
  } catch (err) {
    console.error('Error marking false positive:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Get anomaly statistics
exports.getAnomalyStats = async (req, res) => {
  try {
    const { startDate, endDate, cameraId } = req.query;

    // Build base query
    const query = {};

    // Filter by date range
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    // Filter by camera
    if (cameraId) {
      query.cameraId = mongoose.Types.ObjectId(cameraId);
    }

    // For non-admin users, limit to assigned cameras
    if (req.user.role !== 'admin') {
      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }

      const assignedCameras = await user.getAssignedCameras();
      const cameraIds = assignedCameras.map(c => c._id);

      if (cameraIds.length === 0) {
        return res.json({
          total: 0,
          byType: [],
          byStatus: [],
          bySeverity: [],
          byCamera: [],
          byHour: [],
          responseTime: 0
        });
      }

      query.cameraId = { $in: cameraIds.map(id => mongoose.Types.ObjectId(id)) };
    }

    // Total count
    const total = await Anomaly.countDocuments(query);

    // Group by type
    const byType = await Anomaly.aggregate([
      { $match: query },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Group by status
    const byStatus = await Anomaly.aggregate([
      { $match: query },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Group by severity
    const bySeverity = await Anomaly.aggregate([
      { $match: query },
      { $group: { _id: '$severityLevel', count: { $sum: 1 } } }
    ]);

    // Group by camera
    const byCamera = await Anomaly.aggregate([
      { $match: query },
      { $group: { 
        _id: '$cameraId', 
        count: { $sum: 1 },
        cameraName: { $first: '$cameraName' },
        location: { $first: '$location' }
      } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Group by hour of day
    const byHour = await Anomaly.aggregate([
      { $match: query },
      { 
        $group: { 
          _id: { $hour: '$timestamp' }, 
          count: { $sum: 1 } 
        } 
      },
      { $sort: { '_id': 1 } }
    ]);

    // Calculate average response time
    const avgResponseTime = await Anomaly.aggregate([
      { $match: {
        ...query,
        'acknowledgment.acknowledged': true
      } },
      { 
        $project: { 
          responseTime: { 
            $subtract: ['$acknowledgment.acknowledgedAt', '$timestamp'] 
          }
        } 
      },
      { $group: { _id: null, avgTime: { $avg: '$responseTime' } } }
    ]);

    // Convert ms to seconds
    const responseTime = avgResponseTime.length ? Math.round(avgResponseTime[0].avgTime / 1000) : 0;

    res.json({
      total,
      byType,
      byStatus,
      bySeverity,
      byCamera,
      byHour,
      responseTime
    });
  } catch (err) {
    console.error('Error getting anomaly stats:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Add comment to an anomaly
exports.addComment = async (req, res) => {
  try {
    const { comment } = req.body;
    const anomaly = await Anomaly.findById(req.params.id);

    if (!anomaly) {
      return res.status(404).json({ msg: 'Anomaly not found' });
    }

    if (!comment) {
      return res.status(400).json({ msg: 'Comment text is required' });
    }

    // Log the comment
    const log = new AnomalyLog({
      anomalyId: anomaly._id,
      userId: req.user.id,
      action: 'comment',
      details: { comment },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    await log.save();

    // Add the comment to the anomaly notes
    if (!anomaly.notes) {
      anomaly.notes = '';
    }

    const userComment = `[${new Date().toISOString()}] ${req.user.email}: ${comment}`;
    anomaly.notes = anomaly.notes + '\n' + userComment;

    await anomaly.save();

    res.json({ 
      msg: 'Comment added successfully',
      comment: userComment
    });
  } catch (err) {
    console.error('Error adding comment:', err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// Get anomaly logs
exports.getAnomalyLogs = async (req, res) => {
  try {
    const logs = await AnomalyLog.find({ anomalyId: req.params.id })
      .sort({ timestamp: -1 })
      .populate('userId', 'username email role');

    res.json({ logs });
  } catch (err) {
    console.error('Error fetching anomaly logs:', err);
    res.status(500).json({ msg: 'Server error' });
  }
}; 