const mongoose = require('mongoose');

const anomalyLogSchema = new mongoose.Schema({
  anomalyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Anomaly',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  action: {
    type: String,
    enum: [
      'create', 
      'update',
      'acknowledge', 
      'review',
      'escalate', 
      'resolve', 
      'mark_false_positive',
      'assign',
      'comment',
      'notify',
      'auto_escalate'
    ],
    required: true
  },
  details: {
    type: mongoose.Schema.Types.Mixed
  },
  previousState: {
    type: mongoose.Schema.Types.Mixed
  },
  newState: {
    type: mongoose.Schema.Types.Mixed
  },
  ipAddress: String,
  userAgent: String
});

// Indexes for faster queries
anomalyLogSchema.index({ anomalyId: 1 });
anomalyLogSchema.index({ userId: 1 });
anomalyLogSchema.index({ action: 1 });
anomalyLogSchema.index({ timestamp: -1 });

module.exports = mongoose.model('AnomalyLog', anomalyLogSchema); 