const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receivers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: Date
  }],
  // For broadcast messages to specific roles
  targetRoles: [{
    type: String,
    enum: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer']
  }],
  subject: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  priority: {
    type: String,
    enum: ['normal', 'important', 'urgent', 'emergency'],
    default: 'normal'
  },
  category: {
    type: String,
    enum: ['general', 'incident', 'command', 'alert', 'system'],
    default: 'general'
  },
  // For messages related to specific anomalies
  relatedAnomaly: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Anomaly'
  },
  // For messages related to specific areas
  relatedArea: {
    type: String
  },
  attachments: [{
    name: String,
    type: String,
    url: String,
    size: Number
  }],
  isFromCentralCommand: {
    type: Boolean,
    default: false
  },
  requiresAcknowledgment: {
    type: Boolean,
    default: false
  },
  acknowledgments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    acknowledgedAt: {
      type: Date,
      default: Date.now
    },
    notes: String
  }],
  expiresAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt timestamp before save
messageSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Add indexes for faster queries
messageSchema.index({ sender: 1 });
messageSchema.index({ 'receivers.user': 1 });
messageSchema.index({ targetRoles: 1 });
messageSchema.index({ priority: 1 });
messageSchema.index({ category: 1 });
messageSchema.index({ createdAt: -1 });
messageSchema.index({ relatedAnomaly: 1 });

const Message = mongoose.model('Message', messageSchema);

module.exports = Message; 