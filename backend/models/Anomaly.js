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
    enum: ['violence', 'unauthorized_access', 'suspicious_behavior', 'other'],
    default: 'violence'
  },
  confidence: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  },
  frameData: {
    type: String,  // Store base64 image
    required: true
  },
  location: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['new', 'reviewing', 'resolved', 'false_alarm'],
    default: 'new'
  },
  notes: {
    type: String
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