const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  // Message identification
  messageId: {
    type: String,
    unique: true,
    required: true,
    default: () => `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  },

  // Message content
  subject: {
    type: String,
    trim: true,
    maxlength: 200
  },
  content: {
    type: String,
    required: true,
    maxlength: 5000
  },
  messageType: {
    type: String,
    enum: [
      'text',           // Regular text message
      'alert',          // System alert message
      'alert_resolution', // Alert has been resolved
      'emergency',      // Emergency alert
      'broadcast',      // System-wide broadcast
      'command',        // System command/instruction
      'media',          // Contains media attachments
      'voice',          // Voice message
      'incident_report' // Incident reporting
    ],
    default: 'text'
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'critical'],
    default: 'normal'
  },

  // Sender information
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderRole: {
    type: String,
    enum: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'],
    required: true
  },

  // Recipient information
  recipients: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    userRole: {
      type: String,
      enum: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer']
    },
    deliveredAt: Date,
    readAt: Date,
    acknowledgedAt: Date,
    acknowledgmentNote: String
  }],

  // Group/Broadcast settings
  isBroadcast: {
    type: Boolean,
    default: false
  },
  broadcastTo: [{
    type: String,
    enum: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer']
  }],

  // Media attachments
  attachments: [{
    type: {
      type: String,
      enum: ['image', 'video', 'audio', 'document', 'snapshot'],
      required: true
    },
    filename: {
    type: String,
      required: true
    },
    originalName: String,
    mimeType: String,
    size: Number, // in bytes
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      required: false // GridFS file ID for MongoDB storage
    },
    url: {
    type: String,
    required: true
  },
    thumbnailUrl: String, // for videos and images
    duration: Number, // for audio/video in seconds
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Context information
  relatedTo: {
    type: String,
    enum: ['anomaly', 'camera', 'user', 'system', 'incident', 'general']
  },
  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    // Could reference Camera, Anomaly, User, etc.
  },
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera'
  },
  anomalyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Anomaly'
  },

  // Message status and metadata
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read', 'acknowledged', 'expired', 'recalled'],
    default: 'sent'
  },
  isUrgent: {
    type: Boolean,
    default: false
  },
  requiresAcknowledgment: {
    type: Boolean,
    default: false
  },
  expiresAt: Date,
  
  // Location/Zone context
  location: {
    type: String,
    trim: true
  },
  zoneId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Zone'
  },

  // System message flags
  isSystemGenerated: {
    type: Boolean,
    default: false
  },
  systemEventType: {
    type: String,
    enum: [
      'anomaly_detected',
      'camera_offline',
      'camera_online', 
      'user_login',
      'user_logout',
      'alert_resolved',
      'system_maintenance',
      'emergency_triggered'
    ]
  },

  // Response/Thread information
  parentMessageId: {
      type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
    },
  threadId: String,
  isReply: {
    type: Boolean,
    default: false
  },

  // Timestamps
  sentAt: {
      type: Date,
      default: Date.now
    },
  scheduledFor: Date, // for scheduled messages
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes for better query performance
messageSchema.index({ sender: 1, sentAt: -1 });
messageSchema.index({ 'recipients.user': 1, sentAt: -1 });
messageSchema.index({ messageType: 1, priority: 1 });
messageSchema.index({ status: 1, sentAt: -1 });
messageSchema.index({ relatedTo: 1, relatedId: 1 });
messageSchema.index({ cameraId: 1, sentAt: -1 });
messageSchema.index({ threadId: 1, sentAt: 1 });
messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Pre-save middleware
messageSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Set thread ID if not provided
  if (!this.threadId && !this.isReply) {
    this.threadId = this.messageId;
  }
  
  // Validate broadcast permissions
  if (this.isBroadcast && !['admin', 'security_officer'].includes(this.senderRole)) {
    return next(new Error('Only admin and security officers can send broadcast messages'));
  }
  
  // Validate emergency message permissions
  if (this.messageType === 'emergency' && !['admin', 'security_officer', 'gatekeeper'].includes(this.senderRole)) {
    return next(new Error('Only admin, security officers, and gatekeepers can send emergency messages'));
  }

  next();
});

// Instance methods
messageSchema.methods.markAsDelivered = function(userId) {
  const recipient = this.recipients.find(r => r.user.toString() === userId.toString());
  if (recipient && !recipient.deliveredAt) {
    recipient.deliveredAt = new Date();
  }
  return this.save();
};

messageSchema.methods.markAsRead = function(userId) {
  const recipient = this.recipients.find(r => r.user.toString() === userId.toString());
  if (recipient) {
    if (!recipient.deliveredAt) {
      recipient.deliveredAt = new Date();
    }
    if (!recipient.readAt) {
      recipient.readAt = new Date();
    }
  }
  return this.save();
};

messageSchema.methods.acknowledge = function(userId, note = '') {
  const recipient = this.recipients.find(r => r.user.toString() === userId.toString());
  if (recipient) {
    if (!recipient.deliveredAt) {
      recipient.deliveredAt = new Date();
    }
    if (!recipient.readAt) {
      recipient.readAt = new Date();
    }
    recipient.acknowledgedAt = new Date();
    recipient.acknowledgmentNote = note;
  }
  return this.save();
};

messageSchema.methods.canUserSendTo = function(senderRole, recipientRole) {
  const permissions = {
    admin: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'],
    security_officer: ['admin', 'security_officer', 'operator'],
    gatekeeper: ['admin', 'security_officer', 'gatekeeper'],
    operator: ['admin', 'security_officer', 'operator'],
    viewer: [] // Viewers cannot send messages
  };
  
  return permissions[senderRole]?.includes(recipientRole) || false;
};

// Static methods
messageSchema.statics.getUnreadCount = function(userId) {
  return this.countDocuments({
    'recipients.user': userId,
    'recipients.readAt': { $exists: false }
  });
};

messageSchema.statics.getConversation = function(user1Id, user2Id, limit = 50) {
  return this.find({
    $or: [
      { sender: user1Id, 'recipients.user': user2Id },
      { sender: user2Id, 'recipients.user': user1Id }
    ]
  })
  .sort({ sentAt: -1 })
  .limit(limit)
  .populate('sender', 'username firstName lastName role')
  .populate('recipients.user', 'username firstName lastName role');
};

messageSchema.statics.createSystemMessage = function(messageData) {
  return new this({
    ...messageData,
    isSystemGenerated: true,
    sender: null, // System messages don't have human senders
    senderRole: 'admin' // Treat as admin level for permissions
  });
};

module.exports = mongoose.model('Message', messageSchema); 