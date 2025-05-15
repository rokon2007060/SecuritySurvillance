const mongoose = require('mongoose');

const accessRequestSchema = new mongoose.Schema({
  visitorName: {
    type: String,
    required: true,
    trim: true
  },
  visitorId: {
    type: String,
    required: true,
    trim: true
  },
  reason: {
    type: String,
    required: true
  },
  entryPoint: {
    type: String,
    default: 'Main Gate'
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvalNotes: {
    type: String
  },
  isPreApproved: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending'
  },
  requestedTime: {
    type: Date,
    default: Date.now
  },
  approvedTime: {
    type: Date
  },
  entryTime: {
    type: Date
  },
  exitTime: {
    type: Date
  },
  visitorPhoto: {
    type: String // URL or path to visitor photo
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
accessRequestSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for faster queries
accessRequestSchema.index({ status: 1 });
accessRequestSchema.index({ requestedBy: 1 });
accessRequestSchema.index({ approvedBy: 1 });
accessRequestSchema.index({ requestedTime: 1 });

module.exports = mongoose.model('AccessRequest', accessRequestSchema); 