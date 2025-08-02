const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');
const messageController = require('../controllers/messageController');

// Import the upload middleware from messageController
const { upload } = messageController;

// @route   GET /api/messages
// @desc    Get messages for the current user (inbox)
// @access  Private
router.get('/', auth, messageController.getMessages);

// @route   GET /api/messages/sent
// @desc    Get messages sent by the current user
// @access  Private
router.get('/sent', auth, messageController.getSentMessages);

// @route   GET /api/messages/conversations
// @desc    Get conversations list for the current user
// @access  Private
router.get('/conversations', auth, messageController.getConversations);

// @route   GET /api/messages/conversation/:userId
// @desc    Get conversation with a specific user
// @access  Private
router.get('/conversation/:userId', auth, messageController.getConversationWithUser);

// @route   GET /api/messages/users
// @desc    Get available users to message based on role permissions
// @access  Private
router.get('/users', auth, messageController.getAvailableUsers);

// @route   POST /api/messages
// @desc    Send a new message
// @access  Private
router.post('/', 
  auth, 
  upload.array('attachments', 5), // Allow up to 5 file attachments
  messageController.sendMessage
);

// @route   POST /api/messages/broadcast-alert
// @desc    Send broadcast alert (admin/security only)
// @access  Private (Admin, Security Officer)
router.post('/broadcast-alert', 
  auth, 
  roleAuth(['admin', 'security_officer']), 
  messageController.broadcastAlert
);

// @route   PUT /api/messages/:id/read
// @desc    Mark message as read
// @access  Private
router.put('/:id/read', auth, messageController.markAsRead);

// @route   PUT /api/messages/:id/acknowledge
// @desc    Acknowledge a message
// @access  Private
router.put('/:id/acknowledge', auth, messageController.acknowledgeMessage);

// @route   GET /api/messages/:id
// @desc    Get a specific message by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const message = await Message.findById(req.params.id)
      .populate('sender', 'username firstName lastName role')
      .populate('recipients.user', 'username firstName lastName role')
      .populate('cameraId', 'name location')
      .populate('anomalyId', 'type severity timestamp');

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Check if user is sender or recipient
    const isRecipient = message.recipients.some(r => r.user._id.toString() === req.user.id);
    const isSender = message.sender && message.sender._id.toString() === req.user.id;

    if (!isRecipient && !isSender) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to this message'
      });
    }

    res.json({
      success: true,
      data: message
    });
  } catch (error) {
    console.error('Error fetching message:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching message',
      error: error.message
    });
  }
});

// @route   DELETE /api/messages/:id
// @desc    Delete a message (admin can delete any, users can delete their own)
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const message = await Message.findById(req.params.id);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    const userRole = req.userModel?.role;
    const isAdmin = userRole === 'admin';
    const isMessageSender = message.sender && message.sender.toString() === req.user.id;

    // Admin can delete any message, regular users can only delete their own
    if (!isAdmin && !isMessageSender) {
      return res.status(403).json({
        success: false,
        message: isMessageSender ? 
          'You can only delete your own messages' : 
          'Only administrators can delete messages'
      });
    }

    // Log the deletion for audit purposes
    console.log(`Message ${message._id} deleted by user ${req.user.id} (${userRole})`);

    await Message.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Message deleted successfully',
      deletedBy: {
        userId: req.user.id,
        role: userRole,
        isAdmin
      }
    });
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting message',
      error: error.message
    });
  }
});

// @route   GET /api/messages/statistics/dashboard
// @desc    Get messaging statistics for dashboard
// @access  Private
router.get('/statistics/dashboard', auth, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const User = require('../models/User');
    const mongoose = require('mongoose');
    const userId = req.user.id;

    // Get various message counts
    const [
      totalReceived,
      totalSent,
      unreadCount,
      urgentCount,
      todayReceived,
      todaySent,
      pendingAcknowledgments
    ] = await Promise.all([
      Message.countDocuments({ 'recipients.user': userId }),
      Message.countDocuments({ sender: userId }),
      Message.countDocuments({ 
        'recipients.user': userId, 
        'recipients.readAt': { $exists: false } 
      }),
      Message.countDocuments({ 
        'recipients.user': userId, 
        isUrgent: true,
        'recipients.readAt': { $exists: false }
      }),
      Message.countDocuments({ 
        'recipients.user': userId,
        sentAt: { 
          $gte: new Date(new Date().setHours(0, 0, 0, 0)) 
        }
      }),
      Message.countDocuments({ 
        sender: userId,
        sentAt: { 
          $gte: new Date(new Date().setHours(0, 0, 0, 0)) 
        }
      }),
      Message.countDocuments({ 
        'recipients.user': userId,
        requiresAcknowledgment: true,
        'recipients.acknowledgedAt': { $exists: false }
      })
    ]);

    // Get message type breakdown
    const messageTypeBreakdown = await Message.aggregate([
      { $match: { 'recipients.user': new mongoose.Types.ObjectId(userId) } },
      { $group: { _id: '$messageType', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          totalReceived,
          totalSent,
          unreadCount,
          urgentCount,
          todayReceived,
          todaySent,
          pendingAcknowledgments
        },
        messageTypeBreakdown: messageTypeBreakdown.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    console.error('Error fetching message statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching message statistics',
      error: error.message
    });
  }
});

// @route   POST /api/messages/system/anomaly
// @desc    Send system message for anomaly detection
// @access  Internal (used by anomaly detection system)
router.post('/system/anomaly', auth, async (req, res) => {
  try {
    const {
      anomalyId,
      cameraId,
      content,
      priority = 'high',
      location
    } = req.body;

    const Message = require('../models/Message');
    const User = require('../models/User');

    // Find users who should receive anomaly alerts
    const recipients = await User.find({
      role: { $in: ['admin', 'security_officer'] },
      status: 'active'
    });

    if (recipients.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No recipients found for anomaly alert'
      });
    }

    const systemMessage = Message.createSystemMessage({
      subject: 'ANOMALY DETECTED',
      content,
      messageType: 'alert',
      priority,
      systemEventType: 'anomaly_detected',
      anomalyId,
      cameraId,
      location,
      requiresAcknowledgment: true,
      isUrgent: priority === 'critical',
      recipients: recipients.map(user => ({
        user: user._id,
        userRole: user.role
      }))
    });

    await systemMessage.save();

    // Emit real-time alert
    const io = req.app.get('io');
    if (io) {
      recipients.forEach(recipient => {
        io.to(`user_${recipient._id}`).emit('anomaly_alert', {
          message: systemMessage,
          type: 'anomaly_detected'
        });
      });
    }

    res.status(201).json({
      success: true,
      data: systemMessage,
      message: `Anomaly alert sent to ${recipients.length} users`
    });
  } catch (error) {
    console.error('Error sending anomaly alert:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending anomaly alert',
      error: error.message
    });
  }
});

// @route   POST /api/messages/system/camera-status
// @desc    Send system message for camera status changes
// @access  Internal
router.post('/system/camera-status', auth, async (req, res) => {
  try {
    const {
      cameraId,
      status, // 'online' or 'offline'
      cameraName,
      location
    } = req.body;

    const Message = require('../models/Message');
    const User = require('../models/User');

    // Find admins and security officers
    const recipients = await User.find({
      role: { $in: ['admin', 'security_officer'] },
      status: 'active'
    });

    const systemMessage = Message.createSystemMessage({
      subject: `CAMERA ${status.toUpperCase()}`,
      content: `Camera "${cameraName}" at ${location} is now ${status}`,
      messageType: 'alert',
      priority: status === 'offline' ? 'high' : 'normal',
      systemEventType: status === 'offline' ? 'camera_offline' : 'camera_online',
      cameraId,
      location,
      requiresAcknowledgment: status === 'offline',
      recipients: recipients.map(user => ({
        user: user._id,
        userRole: user.role
      }))
    });

    await systemMessage.save();

    // Emit real-time notification
    const io = req.app.get('io');
    if (io) {
      recipients.forEach(recipient => {
        io.to(`user_${recipient._id}`).emit('camera_status_alert', {
          message: systemMessage,
          type: `camera_${status}`
        });
      });
    }

    res.status(201).json({
      success: true,
      data: systemMessage
    });
  } catch (error) {
    console.error('Error sending camera status alert:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending camera status alert',
      error: error.message
    });
  }
});

// @route   GET /api/messages/attachment/:fileId
// @desc    Serve attachment file from GridFS
// @access  Private
router.get('/attachment/:fileId', auth, messageController.getAttachment);

module.exports = router; 