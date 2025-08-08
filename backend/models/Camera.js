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
  description: {
    type: String,
    trim: true
  },
  type: {
    type: String,
    enum: ['webcam', 'ipcam', 'rtsp'],
    default: 'webcam'
  },
  ipAddress: {
    type: String,
    trim: true
  },
  streamConfig: {
    url: String,
    username: String,
    password: String,
    port: Number,
    path: String,
    protocol: {
      type: String,
      enum: ['rtsp', 'http', 'https', 'ws', 'wss'],
      default: 'rtsp'
    },
    format: {
      type: String,
      enum: ['mjpeg', 'h264', 'raw'],
      default: 'h264'
    },
    // NEW: Webcam device configuration
    linuxDevice: {
      type: String,
      default: '/dev/video0'
    },
    windowsDevice: {
      type: String,
      default: 'video=Integrated Camera'
    },
    framerate: {
      type: Number,
      default: 30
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
    inputFormat: {
      type: String,
      enum: ['v4l2', 'dshow', 'avfoundation'],
      default: 'v4l2' // Linux default
    }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance', 'error'],
    default: 'active'
  },
  recordingSettings: {
    enabled: {
      type: Boolean,
      default: false
    },
    schedule: {
      type: String,
      enum: ['24/7', 'business-hours', 'night', 'custom'],
      default: '24/7'
    },
    retention: {
      type: Number,  // Days to keep recordings
      default: 30
    },
    motionOnly: {
      type: Boolean,
      default: false
    }
  },
  motionDetection: {
    enabled: {
      type: Boolean,
      default: true
    },
    sensitivity: {
      type: Number,
      min: 0,
      max: 100,
      default: 50
    },
    regions: [{
      x: Number,
      y: Number,
      width: Number,
      height: Number
    }]
  },
  ptz: {
    enabled: {
      type: Boolean,
      default: false
    },
    capabilities: {
      pan: Boolean,
      tilt: Boolean,
      zoom: Boolean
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
  analytics: {
    enabled: {
      type: Boolean,
      default: true
    },
    features: {
      faceDetection: Boolean,
      objectDetection: Boolean,
      motionTracking: Boolean,
      crowdAnalysis: Boolean,
      violence: Boolean
    }
  },
  resolution: {
    width: Number,
    height: Number
  },
  lastActive: {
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
  },
  zones: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Zone'
  }],
  accessLevel: {
    type: String,
    enum: ['public', 'restricted', 'private'],
    default: 'restricted'
  }
});

// Update updatedAt timestamp before saving
cameraSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Create indexes for faster queries
cameraSchema.index({ status: 1 });
cameraSchema.index({ location: 1 });
cameraSchema.index({ type: 1 });
cameraSchema.index({ 'zones': 1 });
cameraSchema.index({ 'lastActive': 1 });

// Method to check if camera is online and streaming
cameraSchema.methods.isOnline = function() {
  // If lastActive was within the last 5 minutes and status is active
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return this.status === 'active' && this.lastActive > fiveMinutesAgo;
};

// Method to generate stream URL based on configuration
cameraSchema.methods.getStreamUrl = function() {
  return `/api/camera-management/${this._id}/stream`;
};

// Method to get the actual IP camera URL for streaming
cameraSchema.methods.getIPCameraUrl = function() {
  if (this.type === 'ipcam' || this.type === 'ip' || this.type === 'rtsp') {
    if (this.ipAddress) {
      return this.ipAddress;
    }
    
    // Build URL from streamConfig if ipAddress is not set
    if (this.streamConfig) {
      const { protocol, username, password, port, path } = this.streamConfig;
      const baseUrl = protocol || 'http';
      const auth = username && password ? `${username}:${password}@` : '';
      const portStr = port ? `:${port}` : '';
      const pathStr = path ? `/${path}` : '';
      
      return `${baseUrl}://${auth}${this.ipAddress || 'localhost'}${portStr}${pathStr}`;
    }
  }
  
  return null;
};

// Method to generate proxy stream URL based on configuration
cameraSchema.methods.getProxyStreamUrl = function() {
  return `/api/camera-management/${this._id}/stream?proxy=true`;
};

// Update camera status based on stream activity
cameraSchema.methods.updateStatus = async function(isStreaming) {
  if (isStreaming) {
    this.status = 'active';
    this.lastActive = Date.now();
  } else {
    // Only set to inactive if it's been more than 5 minutes since last activity
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (this.lastActive < fiveMinutesAgo) {
      this.status = 'inactive';
    }
  }
  
  await this.save();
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