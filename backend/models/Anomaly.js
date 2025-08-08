const mongoose = require('mongoose');

const anomalySchema = new mongoose.Schema({
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera',
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  type: {
    type: String,
    enum: ['motion', 'object', 'face', 'violence', 'crowd', 'unknown'],
    default: 'unknown'
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['new', 'acknowledged', 'investigating', 'resolved', 'false_positive'],
    default: 'new'
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  },
  location: {
    zone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Zone'
    },
    coordinates: {
      x: Number,
      y: Number,
      width: Number,
      height: Number
    },
    description: String
  },
  snapshot: {
    imageUrl: String,
    thumbnailUrl: String
  },
  video: {
    recordingUrl: String,
    duration: Number, // in seconds
    startTime: Date,
    endTime: Date
  },
  metadata: {
    objects: [{
      label: String,
      confidence: Number,
      boundingBox: {
        x: Number,
        y: Number,
        width: Number,
        height: Number
      }
    }],
    faceCount: Number,
    personCount: Number
  },
  acknowledgements: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    timestamp: Date,
    notes: String
  }],
  resolution: {
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    timestamp: Date,
    notes: String,
    actions: [String]
  },
  notified: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    method: {
      type: String,
      enum: ['email', 'sms', 'push', 'in_app']
    },
    timestamp: Date,
    acknowledged: Boolean
  }],
  tags: [String],
  
  // Test alert fields
  isTestAlert: {
    type: Boolean,
    default: false
  },
  testMessage: {
    type: String,
    trim: true
  },
  triggeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

// **CRITICAL FIX: Add virtual fields for frontend compatibility**

// Frontend expects 'severityLevel' but schema has 'severity'
anomalySchema.virtual('severityLevel').get(function() {
  return this.severity;
});

// Frontend expects 'createdAt' but schema has 'timestamp'  
anomalySchema.virtual('createdAt').get(function() {
  return this.timestamp;
});

// Frontend expects 'frameData' but schema has 'snapshot.imageUrl'
anomalySchema.virtual('frameData').get(function() {
  return this.snapshot ? this.snapshot.imageUrl : null;
});

// Frontend expects 'cameraName' - will be populated from cameraId
anomalySchema.virtual('cameraName').get(function() {
  return this.cameraId && this.cameraId.name ? this.cameraId.name : 'Unknown Camera';
});

// Frontend expects 'eventType' - use type as alias
anomalySchema.virtual('eventType').get(function() {
  return this.type;
});

// Ensure virtual fields are included in JSON output
anomalySchema.set('toJSON', { virtuals: true });
anomalySchema.set('toObject', { virtuals: true });

// Indexes
anomalySchema.index({ cameraId: 1, timestamp: -1 });
anomalySchema.index({ status: 1 });
anomalySchema.index({ timestamp: -1 });
anomalySchema.index({ severity: 1 });
anomalySchema.index({ 'notified.userId': 1 });
anomalySchema.index({ 'acknowledgements.userId': 1 });

// Method to mark anomaly as acknowledged
anomalySchema.methods.acknowledge = async function(userId, notes = '') {
  // Only acknowledge if status is new
  if (this.status === 'new') {
    this.status = 'acknowledged';
    
    this.acknowledgements.push({
      userId,
      timestamp: new Date(),
      notes
    });
    
    await this.save();
    return true;
  }
  return false;
};

// Method to resolve an anomaly
anomalySchema.methods.resolve = async function(userId, notes = '', actions = []) {
  this.status = 'resolved';
  
  this.resolution = {
    resolvedBy: userId,
    timestamp: new Date(),
    notes,
    actions
  };
  
  await this.save();
  return true;
};

// Method to mark as false positive
anomalySchema.methods.markFalsePositive = async function(userId, notes = '') {
  this.status = 'false_positive';
  
  this.resolution = {
    resolvedBy: userId,
    timestamp: new Date(),
    notes,
    actions: ['marked_false_positive']
  };
  
  await this.save();
  return true;
};

// Static method to get unresolved anomalies
anomalySchema.statics.getUnresolved = function(limit = 100) {
  return this.find({
    status: { $in: ['new', 'acknowledged', 'investigating'] }
  })
  .sort({ timestamp: -1 })
  .limit(limit)
  .populate('cameraId', 'name location')
  .populate('acknowledgements.userId', 'username firstName lastName');
};

// Calculate time since anomaly was detected
anomalySchema.virtual('timeSince').get(function() {
  return Math.round((Date.now() - this.timestamp) / 1000);
});

module.exports = mongoose.model('Anomaly', anomalySchema);