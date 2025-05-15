const mongoose = require('mongoose');

const zoneSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  cameras: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera'
  }],
  coordinates: {
    type: Object,
    default: {}
  },
  detectionSensitivity: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  },
  alertLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  active: {
    type: Boolean,
    default: true
  },
  restrictedAccess: {
    type: Boolean,
    default: false
  },
  authorizedRoles: [{
    type: String,
    enum: ['admin', 'security_officer', 'gatekeeper', 'operator']
  }],
  schedules: [{
    days: [Number], // 0-6 for Sunday-Saturday
    startTime: String, // HH:MM format
    endTime: String    // HH:MM format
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

// Update updatedAt timestamp before save
zoneSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Add indexes for faster queries
zoneSchema.index({ name: 1 });
zoneSchema.index({ active: 1 });
zoneSchema.index({ 'cameras': 1 });

const Zone = mongoose.model('Zone', zoneSchema);

module.exports = Zone; 