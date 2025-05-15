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
  isActive: {
    type: Boolean,
    default: true
  },
  coordinates: {
    // Points defining the polygon zone on the camera view
    type: [[Number]], // Array of [x, y] coordinates
    default: []
  },
  sensitivity: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.7
  },
  ignoreZone: {
    type: Boolean,
    default: false
  }
});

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
    enum: ['webcam', 'ip_camera', 'ptz_camera'],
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
    },
    ptz: {
      enabled: {
        type: Boolean,
        default: false
      },
      autoTrack: {
        type: Boolean,
        default: false
      },
      presets: [{
        name: String,
        position: {
          pan: Number,
          tilt: Number,
          zoom: Number
        }
      }]
    },
    // Schedule-based sensitivity settings
    schedules: [{
      name: String,
      days: [Number], // 0-6 for Sunday-Saturday
      startTime: String, // HH:MM format
      endTime: String,   // HH:MM format
      sensitivity: Number
    }]
  },
  // List of zones within this camera's view
  zones: [zoneSchema],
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

// Method to check if a point is in a specific zone
cameraSchema.methods.isPointInZone = function(point, zoneId) {
  if (!this.zones || this.zones.length === 0) return false;
  
  const zone = zoneId ? 
    this.zones.find(z => z._id.toString() === zoneId.toString()) : 
    this.zones.find(z => z.isActive && !z.ignoreZone);
  
  if (!zone || !zone.coordinates || zone.coordinates.length < 3) return false;
  
  // Implementation of point-in-polygon algorithm
  const x = point[0], y = point[1];
  let inside = false;
  
  for (let i = 0, j = zone.coordinates.length - 1; i < zone.coordinates.length; j = i++) {
    const xi = zone.coordinates[i][0], yi = zone.coordinates[i][1];
    const xj = zone.coordinates[j][0], yj = zone.coordinates[j][1];
    
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  
  return inside;
};

module.exports = mongoose.model('Camera', cameraSchema);