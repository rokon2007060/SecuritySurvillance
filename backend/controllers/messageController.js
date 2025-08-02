const Message = require('../models/Message');
const User = require('../models/User');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

// Role-based messaging permissions
const MESSAGING_PERMISSIONS = {
  admin: {
    canSendTo: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'],
    canBroadcast: true,
    canSendEmergency: true,
    canSendCommands: true
  },
  security_officer: {
    canSendTo: ['admin', 'security_officer', 'operator'],
    canBroadcast: true,
    canSendEmergency: true,
    canSendCommands: true
  },
  gatekeeper: {
    canSendTo: ['admin', 'security_officer', 'gatekeeper'],
    canBroadcast: false,
    canSendEmergency: true,
    canSendCommands: false
  },
  operator: {
    canSendTo: ['admin', 'security_officer', 'operator'],
    canBroadcast: false,
    canSendEmergency: false,
    canSendCommands: false
  },
  viewer: {
    canSendTo: [],
    canBroadcast: false,
    canSendEmergency: false,
    canSendCommands: false
  }
};

// File storage configuration for message attachments
const storage = multer.memoryStorage(); // Store in memory for MongoDB upload

// Initialize GridFS bucket
let bucket;
mongoose.connection.once('open', () => {
  bucket = new GridFSBucket(mongoose.connection.db, {
    bucketName: 'messageAttachments'
  });
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 5 // Maximum 5 files per message
  },
  fileFilter: (req, file, cb) => {
    // Allow images, videos, audio, and documents
    const allowedTypes = /jpeg|jpg|png|gif|mp4|mov|avi|mp3|wav|pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Unsupported file type'));
    }
  }
});

// Helper function to check messaging permissions
const checkMessagePermission = (senderRole, recipientRole, messageType) => {
  const permissions = MESSAGING_PERMISSIONS[senderRole];
  if (!permissions) return false;

  // Check if sender can send to recipient
  if (!permissions.canSendTo.includes(recipientRole)) return false;

  // Check specific message type permissions
  switch (messageType) {
    case 'broadcast':
      return permissions.canBroadcast;
    case 'emergency':
      return permissions.canSendEmergency;
    case 'command':
      return permissions.canSendCommands;
    default:
      return true;
  }
};

// @route   GET /api/messages
// @desc    Get messages for the current user (inbox)
// @access  Private
exports.getMessages = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      messageType,
      priority,
      status,
      unreadOnly,
      threadId
    } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    let query = { 'recipients.user': req.user.id };

    if (messageType) query.messageType = messageType;
    if (priority) query.priority = priority;
    if (status) query.status = status;
    if (threadId) query.threadId = threadId;
    if (unreadOnly === 'true') {
      query['recipients.readAt'] = { $exists: false };
    }

    // Get messages with pagination
    const messages = await Message.find(query)
      .sort({ sentAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('sender', 'username firstName lastName role')
      .populate('recipients.user', 'username firstName lastName role')
      .populate('cameraId', 'name location')
      .populate('anomalyId', 'type severity timestamp');

    const total = await Message.countDocuments(query);
    const unreadCount = await Message.getUnreadCount(req.user.id);

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: pageNum,
          totalPages: Math.ceil(total / limitNum),
          totalMessages: total,
          hasNext: pageNum < Math.ceil(total / limitNum),
          hasPrev: pageNum > 1
        },
        unreadCount
      }
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching messages',
      error: error.message
    });
  }
};

// @route   GET /api/messages/sent
// @desc    Get messages sent by the current user
// @access  Private
exports.getSentMessages = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const messages = await Message.find({ sender: req.user.id })
      .sort({ sentAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('recipients.user', 'username firstName lastName role')
      .populate('cameraId', 'name location');

    const total = await Message.countDocuments({ sender: req.user.id });

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: pageNum,
          totalPages: Math.ceil(total / limitNum),
          totalMessages: total
        }
      }
    });
  } catch (error) {
    console.error('Error fetching sent messages:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sent messages',
      error: error.message
    });
  }
};

// @route   POST /api/messages
// @desc    Send a new message
// @access  Private
exports.sendMessage = async (req, res) => {
  try {
    const {
      subject,
      content,
      messageType = 'text',
      priority = 'normal',
      recipients: rawRecipients = [],
      isBroadcast = false,
      broadcastTo: rawBroadcastTo = [],
      requiresAcknowledgment = false,
      relatedTo,
      relatedId,
      cameraId,
      anomalyId,
      location,
      parentMessageId,
      isUrgent = false
    } = req.body;

    // Parse recipients and broadcastTo if they come as stringified JSON (from FormData)
    let recipients = rawRecipients;
    let broadcastTo = rawBroadcastTo;
    
    if (typeof recipients === 'string') {
      try {
        recipients = JSON.parse(recipients);
      } catch (e) {
        recipients = [];
      }
    }
    
    if (typeof broadcastTo === 'string') {
      try {
        broadcastTo = JSON.parse(broadcastTo);
      } catch (e) {
        broadcastTo = [];
      }
    }

    // Get sender information
    const sender = await User.findById(req.user.id);
    if (!sender) {
      return res.status(404).json({
        success: false,
        message: 'Sender not found'
      });
    }

    // Prepare message data
    const messageData = {
      subject: subject || (messageType === 'text' ? 'Message' : messageType.toUpperCase()),
      content,
      messageType,
      priority,
      sender: sender._id,
      senderRole: sender.role,
      isBroadcast,
      requiresAcknowledgment,
      relatedTo,
      relatedId,
      cameraId,
      anomalyId,
      location,
      isUrgent,
      recipients: [],
      attachments: []
    };

    // Handle thread/reply logic
    if (parentMessageId) {
      const parentMessage = await Message.findById(parentMessageId);
      if (parentMessage) {
        messageData.parentMessageId = parentMessageId;
        messageData.threadId = parentMessage.threadId;
        messageData.isReply = true;
      }
    }

    // Handle broadcast messages
    if (isBroadcast && broadcastTo.length > 0) {
      if (!MESSAGING_PERMISSIONS[sender.role]?.canBroadcast) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to send broadcast messages'
        });
      }

      // Find users with specified roles
      const broadcastUsers = await User.find({
        role: { $in: broadcastTo },
        status: 'active',
        _id: { $ne: sender._id } // Don't send to self
      });

      messageData.broadcastTo = broadcastTo;
      messageData.recipients = broadcastUsers.map(user => ({
        user: user._id,
        userRole: user.role
      }));
    } else {
      // Handle direct messages
      if (recipients.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'At least one recipient is required'
        });
      }

      // Validate recipients and permissions
      const recipientUsers = await User.find({
        _id: { $in: recipients },
        status: 'active'
      });

      for (const recipientUser of recipientUsers) {
        if (!checkMessagePermission(sender.role, recipientUser.role, messageType)) {
          return res.status(403).json({
            success: false,
            message: `You do not have permission to send ${messageType} messages to ${recipientUser.role}s`
          });
        }
      }

      messageData.recipients = recipientUsers.map(user => ({
        user: user._id,
        userRole: user.role
      }));
    }

    // Handle file attachments if any
    if (req.files && req.files.length > 0) {
      messageData.messageType = 'media';
      messageData.attachments = [];

      // Upload each file to GridFS
      for (const file of req.files) {
        try {
          const filename = `${Date.now()}-${Math.round(Math.random() * 1E9)}-${file.originalname}`;
          
          // Create upload stream to GridFS
          const uploadStream = bucket.openUploadStream(filename, {
            metadata: {
              originalName: file.originalname,
              mimeType: file.mimetype,
              uploadedAt: new Date(),
              messageId: null // Will be set after message creation
            }
          });

          // Upload file buffer to GridFS
          await new Promise((resolve, reject) => {
            uploadStream.end(file.buffer, (error) => {
              if (error) {
                console.error('GridFS upload error:', error);
                reject(error);
              } else {
                resolve();
              }
            });
          });

          // Add attachment info to message
          messageData.attachments.push({
            type: file.mimetype.startsWith('image/') ? 'image' :
                  file.mimetype.startsWith('video/') ? 'video' :
                  file.mimetype.startsWith('audio/') ? 'audio' : 'document',
            filename: filename,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            fileId: uploadStream.id, // GridFS file ID
            url: `${req.protocol}://${req.get('host')}/api/messages/attachment/${uploadStream.id}`
          });
        } catch (error) {
          console.error('Error uploading file to GridFS:', error);
          throw new Error(`Failed to upload file: ${file.originalname}`);
        }
      }
    }

    // Create and save message
    const message = new Message(messageData);
    await message.save();

    // Update GridFS file metadata with message ID
    if (messageData.attachments && messageData.attachments.length > 0) {
      try {
        for (const attachment of messageData.attachments) {
          if (attachment.fileId) {
            await bucket.find({ _id: attachment.fileId }).forEach(async (file) => {
              // Update the metadata to include message ID
              const updatedMetadata = {
                ...file.metadata,
                messageId: message._id.toString()
              };
              
              // GridFS doesn't support direct metadata updates, but we can track this relationship
              console.log(`File ${attachment.fileId} linked to message ${message._id}`);
            });
          }
        }
      } catch (error) {
        console.error('Error updating GridFS metadata:', error);
        // Don't fail the message creation for this
      }
    }

    // Populate the saved message
    await message.populate([
      { path: 'sender', select: 'username firstName lastName role' },
      { path: 'recipients.user', select: 'username firstName lastName role' },
      { path: 'cameraId', select: 'name location' }
    ]);

    // Emit real-time notification to recipients
    const io = req.app.get('io');
    if (io) {
      message.recipients.forEach(recipient => {
        io.to(`user_${recipient.user._id}`).emit('new_message', {
          message,
          type: 'message_received'
        });
      });
    }

    res.status(201).json({
      success: true,
      data: message,
      message: `Message sent to ${message.recipients.length} recipient(s)`
    });

  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message',
      error: error.message
    });
  }
};

// @route   PUT /api/messages/:id/read
// @desc    Mark message as read
// @access  Private
exports.markAsRead = async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    await message.markAsRead(req.user.id);

    // Emit read receipt to sender
    const io = req.app.get('io');
    if (io && message.sender) {
      io.to(`user_${message.sender}`).emit('message_read', {
        messageId: message._id,
        readBy: req.user.id,
        readAt: new Date()
      });
    }

    res.json({
      success: true,
      message: 'Message marked as read'
    });
  } catch (error) {
    console.error('Error marking message as read:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking message as read',
      error: error.message
    });
  }
};

// @route   PUT /api/messages/:id/acknowledge
// @desc    Acknowledge a message
// @access  Private
exports.acknowledgeMessage = async (req, res) => {
  try {
    const { note } = req.body;
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    await message.acknowledge(req.user.id, note);

    // Emit acknowledgment to sender
    const io = req.app.get('io');
    if (io && message.sender) {
      io.to(`user_${message.sender}`).emit('message_acknowledged', {
        messageId: message._id,
        acknowledgedBy: req.user.id,
        acknowledgedAt: new Date(),
        note
      });
    }

    res.json({
      success: true,
      message: 'Message acknowledged successfully'
    });
  } catch (error) {
    console.error('Error acknowledging message:', error);
    res.status(500).json({
      success: false,
      message: 'Error acknowledging message',
      error: error.message
    });
  }
};

// @route   GET /api/messages/conversations
// @desc    Get conversations list for the current user
// @access  Private
exports.getConversations = async (req, res) => {
  try {
    // Get latest message for each conversation
    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [
            { sender: req.user.id },
            { 'recipients.user': req.user.id }
          ],
          isBroadcast: false
        }
      },
      {
        $sort: { sentAt: -1 }
      },
      {
        $group: {
          _id: {
            $cond: {
              if: { $eq: ['$sender', req.user.id] },
              then: '$recipients.user',
              else: '$sender'
            }
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: {
                if: {
                  $and: [
                    { $ne: ['$sender', req.user.id] },
                    { $not: { $ifNull: ['$recipients.readAt', false] } }
                  ]
                },
                then: 1,
                else: 0
              }
            }
          }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'otherUser'
        }
      },
      {
        $sort: { 'lastMessage.sentAt': -1 }
      }
    ]);

    res.json({
      success: true,
      data: conversations
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversations',
      error: error.message
    });
  }
};

// @route   GET /api/messages/conversation/:userId
// @desc    Get conversation with a specific user
// @access  Private
exports.getConversationWithUser = async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const otherUserId = req.params.userId;

    const messages = await Message.getConversation(req.user.id, otherUserId, parseInt(limit));

    res.json({
      success: true,
      data: messages
    });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversation',
      error: error.message
    });
  }
};

// @route   POST /api/messages/broadcast-alert
// @desc    Send broadcast alert (admin/security only)
// @access  Private
exports.broadcastAlert = async (req, res) => {
  try {
    const { content, priority = 'high', messageType = 'alert', recipientRoles } = req.body;

    const sender = await User.findById(req.user.id);
    if (!['admin', 'security_officer'].includes(sender.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only admin and security officers can send broadcast alerts'
      });
    }

    // Create system alert message
    const alertMessage = new Message({
      subject: `${messageType.toUpperCase()}: System Alert`,
      content,
      messageType,
      priority,
      sender: sender._id,
      senderRole: sender.role,
      isBroadcast: true,
      broadcastTo: recipientRoles || ['admin', 'security_officer', 'gatekeeper', 'operator'],
      requiresAcknowledgment: true,
      isSystemGenerated: false,
      isUrgent: priority === 'critical'
    });

    // Find all active users with specified roles
    const recipients = await User.find({
      role: { $in: alertMessage.broadcastTo },
      status: 'active',
      _id: { $ne: sender._id }
    });

    alertMessage.recipients = recipients.map(user => ({
      user: user._id,
      userRole: user.role
    }));

    await alertMessage.save();
    await alertMessage.populate([
      { path: 'sender', select: 'username firstName lastName role' },
      { path: 'recipients.user', select: 'username firstName lastName role' }
    ]);

    // Emit real-time alert to all recipients
    const io = req.app.get('io');
    if (io) {
      recipients.forEach(recipient => {
        io.to(`user_${recipient._id}`).emit('broadcast_alert', {
          message: alertMessage,
          type: 'alert_received'
        });
      });
    }

    res.status(201).json({
      success: true,
      data: alertMessage,
      message: `Alert broadcasted to ${recipients.length} users`
    });
  } catch (error) {
    console.error('Error broadcasting alert:', error);
    res.status(500).json({
      success: false,
      message: 'Error broadcasting alert',
      error: error.message
    });
  }
};

// @route   GET /api/messages/users
// @desc    Get available users to message based on role permissions
// @access  Private
exports.getAvailableUsers = async (req, res) => {
  try {
    const sender = await User.findById(req.user.id);
    const permissions = MESSAGING_PERMISSIONS[sender.role];

    if (!permissions || permissions.canSendTo.length === 0) {
      return res.json({
        success: true,
        data: []
      });
    }

    const users = await User.find({
      role: { $in: permissions.canSendTo },
      status: 'active',
      _id: { $ne: req.user.id } // Exclude self
    }).select('username firstName lastName email role');

    res.json({
      success: true,
      data: users
    });
  } catch (error) {
    console.error('Error fetching available users:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available users',
      error: error.message
    });
  }
};

// @route   GET /api/messages/attachment/:fileId
// @desc    Serve attachment file from GridFS
// @access  Private
exports.getAttachment = async (req, res) => {
  try {
    const { fileId } = req.params;
    
    if (!bucket) {
      return res.status(500).json({
        success: false,
        message: 'Database connection not ready'
      });
    }

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID'
      });
    }

    // Get file info from GridFS
    const files = await bucket.find({ _id: new mongoose.Types.ObjectId(fileId) }).toArray();
    
    if (!files || files.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    const file = files[0];
    
    // Set appropriate headers
    res.set({
      'Content-Type': file.metadata?.mimeType || 'application/octet-stream',
      'Content-Length': file.length,
      'Content-Disposition': `inline; filename="${file.metadata?.originalName || file.filename}"`,
      'Cache-Control': 'public, max-age=31536000' // Cache for 1 year
    });

    // Create download stream and pipe to response
    const downloadStream = bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));
    
    downloadStream.on('error', (error) => {
      console.error('GridFS download error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Error downloading file'
        });
      }
    });

    downloadStream.pipe(res);

  } catch (error) {
    console.error('Error serving attachment:', error);
    res.status(500).json({
      success: false,
      message: 'Error serving attachment',
      error: error.message
    });
  }
};

module.exports = {
  upload,
  ...exports
}; 