const mongoose = require('mongoose');

const videoRecordingSchema = new mongoose.Schema({
  cameraId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Camera',
    required: true,
    index: true
  },
  recordingId: {
    type: String,
    unique: true,
    sparse: true, // Allow null values
    index: true
  },
  filename: {
    type: String,
    required: true
  },
  fileId: {
    type: mongoose.Schema.Types.ObjectId,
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
    required: true,
    index: true
  },
  duration: {
    type: Number, // Duration in seconds
    required: true
  },
  fileSize: {
    type: Number, // Size in bytes
    required: true
  },
  resolution: {
    width: {
      type: Number,
      default: 1280
    },
    height: {
      type: Number,
      default: 720
    }
  },
  fps: {
    type: Number,
    default: 30
  },
  bitrate: {
    type: Number, // kbps
    default: 1000
  },
  format: {
    type: String,
    default: 'mp4'
  },
  status: {
    type: String,
    enum: ['recording', 'completed', 'error', 'deleted'],
    default: 'recording',
    index: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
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
videoRecordingSchema.index({ cameraId: 1, status: 1 });
videoRecordingSchema.index({ startTime: 1, endTime: 1 });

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
videoRecordingSchema.methods.getFileSizeString = function() {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (this.fileSize === 0) return '0 Bytes';
  const i = Math.floor(Math.log(this.fileSize) / Math.log(1024));
  return Math.round(this.fileSize / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
};

// Static method to get recordings for a camera within a time range
videoRecordingSchema.statics.getRecordingsForCamera = async function(cameraId, startTime, endTime) {
  return await this.find({
    cameraId,
    startTime: { $gte: startTime },
    endTime: { $lte: endTime },
    status: 'completed',
    isActive: true
  }).sort({ startTime: 1 });
};

// Static method to get the latest recording for a camera
videoRecordingSchema.statics.getLatestRecording = async function(cameraId) {
  return await this.findOne({
    cameraId,
    status: 'completed',
    isActive: true
  }).sort({ endTime: -1 });
};

// Static method to get active recording for a camera
videoRecordingSchema.statics.getActiveRecording = async function(cameraId) {
  return await this.findOne({
    cameraId,
    status: 'recording',
    isActive: true
  });
};

// Static method to clean up old recordings (keep only 2 hours)
videoRecordingSchema.statics.cleanupOldRecordings = async function(cameraId) {
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  
  const oldRecordings = await this.find({
    cameraId,
    endTime: { $lt: twoHoursAgo },
    isActive: true
  });
  
  for (const recording of oldRecordings) {
    recording.isActive = false;
    recording.status = 'deleted';
    await recording.save();
  }
  
  return oldRecordings.length;
};

module.exports = mongoose.model('VideoRecording', videoRecordingSchema); 