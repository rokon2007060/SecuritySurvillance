const mongoose = require('mongoose');

const videoRecordingSchema = new mongoose.Schema({
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera',
    required: true,
    index: true
  },
  startTime: {
    type: Date,
    required: true,
    index: true
  },
  endTime: {
    type: Date,
    required: false // Make it optional during creation
  },
  duration: {
    type: Number, // Duration in seconds
    required: false // Make it optional during creation
  },
  size: {
    type: Number, // File size in bytes
    required: false // Make it optional during creation
  },
  format: {
    type: String,
    enum: ['mp4', 'webm', 'avi', 'mov'],
    default: 'mp4'
  },
  resolution: {
    width: Number,
    height: Number
  },
  fps: {
    type: Number,
    default: 30
  },
  bitrate: {
    type: Number, // Video bitrate in kbps
    default: 1000
  },
  fileId: {
    type: mongoose.Schema.Types.ObjectId, // GridFS file ID
    required: false // Make it optional
  },
  filePath: {
    type: String, // Local file path for backup
    required: true
  },
  status: {
    type: String,
    enum: ['processing', 'recording', 'available', 'error', 'deleted'], // Added 'recording'
    default: 'processing'
  },
  // NEW: Continuous recording support
  isContinuous: {
    type: Boolean,
    default: false,
    index: true
  },
  // NEW: File rotation tracking
  rotationCount: {
    type: Number,
    default: 0
  },
  // NEW: Previous file path for continuity
  previousFilePath: {
    type: String,
    required: false
  },
  // NEW: Stream information for enhanced fallback tracking
  streamType: {
    type: String,
    enum: ['direct_device', 'browser_webcam', 'public_webcam', 'auth_webcam', 'websocket_stream', 'test_pattern', 'rtsp', 'http'],
    required: false
  },
  fallbackUsed: {
    type: Boolean,
    default: false
  },
  streamDescription: {
    type: String,
    required: false
  },
  segmentNumber: {
    type: Number,
    default: 0
  },
  metadata: {
    motionDetected: {
      type: Boolean,
      default: false
    },
    anomalyDetected: {
      type: Boolean,
      default: false
    },
    tags: [String],
    notes: String
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update updatedAt timestamp before saving
videoRecordingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Create indexes for faster queries
videoRecordingSchema.index({ cameraId: 1, startTime: -1 });
videoRecordingSchema.index({ status: 1 });
videoRecordingSchema.index({ 'metadata.motionDetected': 1 });
videoRecordingSchema.index({ 'metadata.anomalyDetected': 1 });
// NEW: Index for continuous recordings
videoRecordingSchema.index({ cameraId: 1, isContinuous: 1 });

// Method to get recording duration in human readable format
videoRecordingSchema.methods.getDurationString = function() {
  const hours = Math.floor(this.duration / 3600);
  const minutes = Math.floor((this.duration % 3600) / 60);
  const seconds = this.duration % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

// Method to get file size in human readable format
videoRecordingSchema.methods.getSizeString = function() {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(this.size) / Math.log(1024));
  return Math.round(this.size / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
};

// NEW: Static method to get continuous recording for a camera
videoRecordingSchema.statics.getContinuousRecording = function(cameraId) {
  return this.findOne({
    cameraId,
    isContinuous: true,
    status: { $in: ['recording', 'available'] }
  });
};

// NEW: Static method to create or update continuous recording
videoRecordingSchema.statics.createOrUpdateContinuous = function(cameraId, filePath, options = {}) {
  return this.findOneAndUpdate(
    { cameraId, isContinuous: true },
    {
      $setOnInsert: {
        startTime: new Date(),
        isContinuous: true
        // Don't set streamType, fallbackUsed, etc. here to avoid conflicts
      },
      $set: {
        filePath,
        status: 'recording',
        updatedAt: new Date(),
        // Set all options in $set only
        ...options
      }
    },
    { upsert: true, new: true }
  );
};

// Static method to get recordings for a camera within a time range
videoRecordingSchema.statics.getRecordingsByTimeRange = function(cameraId, startTime, endTime) {
  return this.find({
    cameraId,
    startTime: { $gte: startTime, $lte: endTime },
    status: 'available'
  }).sort({ startTime: 1 });
};

// Static method to get recent recordings for a camera
videoRecordingSchema.statics.getRecentRecordings = function(cameraId, limit = 10) {
  return this.find({
    cameraId,
    status: 'available'
  })
  .sort({ startTime: -1 })
  .limit(limit);
};

// Static method to clean up old recordings
videoRecordingSchema.statics.cleanupOldRecordings = function(retentionHours = 2) {
  const cutoffTime = new Date(Date.now() - (retentionHours * 60 * 60 * 1000));
  return this.deleteMany({
    startTime: { $lt: cutoffTime },
    status: 'available',
    isContinuous: { $ne: true } // Don't delete continuous recordings
  });
};

module.exports = mongoose.model('VideoRecording', videoRecordingSchema); 