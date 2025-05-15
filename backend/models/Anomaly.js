const mongoose = require('mongoose');

const anomalySchema = new mongoose.Schema({
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera',
    required: true
  },
  // Camera zone where the anomaly was detected (if applicable)
  zoneId: {
    type: mongoose.Schema.Types.ObjectId
  },
  // Enhanced list of specific anomaly types
  type: {
    type: String,
    required: true,
    enum: [
      'violence', 'fighting', 'punching', 'kicking', 'pushing', 'slapping',
      'crowd_gathering', 'running', 'falling', 'loitering', 'vehicle_hijacking', 
      'masked_face', 'unauthorized_access', 'weapon', 'suspicious_behavior', 
      'distress', 'object_left', 'object_removed', 'other'
    ],
    default: 'violence'
  },
  // Broader category of event
  eventType: {
    type: String,
    enum: [
      'violence', 'unusual_behavior', 'accident', 'suspicious_behavior',
      'unauthorized_access', 'theft', 'emergency', 'other'
    ],
    default: 'violence'
  },
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  },
  severityLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  boundingBox: {
    type: [Number], // [x1, y1, x2, y2]
    default: null
  },
  // Multiple frames for context (limit to 3 to save space)
  frames: [{
    data: String, // base64 image
    timestamp: Date,
    hasAnomaly: Boolean
  }],
  frameData: {
    type: String,  // Primary frame as base64 image
    required: true
  },
  location: {
    type: String,
    required: true
  },
  cameraName: {
    type: String,
    default: 'Unknown Camera'
  },
  status: {
    type: String,
    enum: ['new', 'acknowledged', 'reviewing', 'confirmed', 'resolved', 'false_alarm', 'escalated'],
    default: 'new'
  },
  // Escalation tracking
  escalation: {
    level: {
      type: Number,
      default: 0, // 0 = not escalated, 1-3 = escalation levels
      min: 0,
      max: 3
    },
    escalatedAt: Date,
    escalatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    urgency: {
      type: String,
      enum: ['normal', 'urgent', 'emergency'],
      default: 'normal'
    }
  },
  // Incident acknowledgment system
  acknowledgment: {
    acknowledged: {
      type: Boolean,
      default: false
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    acknowledgedAt: Date,
    feedback: {
      type: String,
      enum: ['true_positive', 'false_positive', 'needs_review', 'escalate'],
      default: 'true_positive'
    },
    notes: String
  },
  reviewed: {
    type: Boolean,
    default: false
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  // Resolution info
  resolution: {
    resolved: {
    type: Boolean,
    default: false
  },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    resolvedAt: Date,
    actionTaken: String,
    outcome: String
  },
  // For ML model training feedback
  mlFeedback: {
    isValidDetection: {
      type: Boolean,
      default: true
    },
    correctType: {
      type: Boolean,
      default: true
    },
    correctSeverity: {
      type: Boolean,
      default: true
    },
    suggestedCorrectType: String,
    suggestedCorrectSeverity: String,
    submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
    submittedAt: Date
  },
  notes: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  // Related anomalies (for grouping incidents in the same area/time)
  relatedAnomalies: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Anomaly'
  }],
  // Notification tracking
  notifiedUsers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    notificationType: {
      type: String,
      enum: ['email', 'sms', 'push', 'in-app']
    },
    sentAt: {
      type: Date,
      default: Date.now
    },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'failed'],
      default: 'pending'
    },
    responseStatus: {
      type: String,
      enum: ['pending', 'acknowledged', 'ignored'],
      default: 'pending'
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
anomalySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for faster queries
anomalySchema.index({ cameraId: 1 });
anomalySchema.index({ zoneId: 1 });
anomalySchema.index({ type: 1 });
anomalySchema.index({ eventType: 1 });
anomalySchema.index({ severityLevel: 1 });
anomalySchema.index({ status: 1 });
anomalySchema.index({ timestamp: -1 });
anomalySchema.index({ 'resolution.resolved': 1 });
anomalySchema.index({ 'escalation.level': 1 });
anomalySchema.index({ 'acknowledgment.acknowledged': 1 });

// Static method to find nearby anomalies (same camera, similar time)
anomalySchema.statics.findNearbyAnomalies = async function(anomalyId, timeWindowMinutes = 5) {
  const anomaly = await this.findById(anomalyId);
  if (!anomaly) return [];
  
  const timeWindowMs = timeWindowMinutes * 60 * 1000;
  const startTime = new Date(anomaly.timestamp.getTime() - timeWindowMs);
  const endTime = new Date(anomaly.timestamp.getTime() + timeWindowMs);
  
  return this.find({
    _id: { $ne: anomalyId },
    cameraId: anomaly.cameraId,
    timestamp: { $gte: startTime, $lte: endTime }
  }).sort({ timestamp: 1 });
};

// Method to get escalation history
anomalySchema.methods.getEscalationHistory = async function() {
  const AnomalyLog = mongoose.model('AnomalyLog');
  return AnomalyLog.find({
    anomalyId: this._id,
    action: { $in: ['escalate', 'acknowledge', 'resolve'] }
  }).sort({ timestamp: 1 }).populate('userId', 'username email role');
};

// Method to calculate response time
anomalySchema.methods.getResponseTime = function() {
  if (!this.acknowledgment.acknowledgedAt) return null;
  
  return this.acknowledgment.acknowledgedAt.getTime() - this.timestamp.getTime();
};

module.exports = mongoose.model('Anomaly', anomalySchema);