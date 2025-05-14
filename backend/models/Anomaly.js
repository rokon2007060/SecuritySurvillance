const mongoose = require('mongoose');

const anomalySchema = new mongoose.Schema({
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera',
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['violence', 'fighting', 'punching', 'kicking', 'pushing', 'slapping', 'unauthorized_access', 'suspicious_behavior', 'other'],
    default: 'violence'
  },
  eventType: {
    type: String,
    enum: ['violence', 'normal', 'unauthorized_access', 'suspicious_behavior', 'other'],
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
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  boundingBox: {
    type: [Number], // [x1, y1, x2, y2]
    default: null
  },
  frameData: {
    type: String,  // Store base64 image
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
    enum: ['new', 'reviewing', 'resolved', 'false_alarm'],
    default: 'new'
  },
  reviewed: {
    type: Boolean,
    default: false
  },
  notes: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now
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

// Update the updatedAt field before saving
anomalySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Anomaly', anomalySchema);