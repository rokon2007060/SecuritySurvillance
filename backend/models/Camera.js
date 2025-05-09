const mongoose = require('mongoose');

const cameraSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  location: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    required: true,
    enum: ['webcam', 'ip_camera'],
    default: 'webcam'
  },
  ipAddress: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    required: true,
    enum: ['active', 'inactive', 'maintenance', 'error'],
    default: 'active'
  },
  streamConfig: {
    url: {
      type: String,
      trim: true
    },
    protocol: {
      type: String,
      enum: ['rtsp', 'http', 'https', 'ws', 'wss'],
      default: 'http'
    },
    port: {
      type: Number,
      default: 80
    },
    username: String,
    password: String,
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
    }
  },
  settings: {
    detectionSensitivity: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.7
    },
    motionDetection: {
      enabled: {
        type: Boolean,
        default: true
      },
      threshold: {
        type: Number,
        min: 0,
        max: 1,
        default: 0.5
      }
    },
    recording: {
      enabled: {
        type: Boolean,
        default: true
      },
      duration: {
        type: Number,
        default: 30
      }
    }
  },
  lastActive: {
    type: Date,
    default: Date.now
  },
  lastError: {
    message: String,
    timestamp: Date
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
cameraSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Method to get stream URL
cameraSchema.methods.getStreamUrl = function() {
  if (this.type === 'webcam') {
    return `/api/cameras/${this._id}/stream`;
  }
  
  const { url, protocol, port, username, password } = this.streamConfig;
  if (!url) return null;

  let streamUrl = url;
  if (username && password) {
    const auth = `${username}:${password}@`;
    streamUrl = streamUrl.replace('://', `://${auth}`);
  }
  
  return streamUrl;
};

// Method to check camera status
cameraSchema.methods.checkStatus = async function() {
  try {
    // Update last active timestamp
    this.lastActive = new Date();
    await this.save();
    return true;
  } catch (error) {
    this.status = 'error';
    this.lastError = {
      message: error.message,
      timestamp: new Date()
    };
    await this.save();
    return false;
  }
};

module.exports = mongoose.model('Camera', cameraSchema);