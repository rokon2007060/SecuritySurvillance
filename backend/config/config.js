/**
 * Application Configuration
 */

module.exports = {
  // Server configuration
  server: {
    port: process.env.PORT || 5000,
    host: process.env.HOST || 'localhost'
  },

  // Database configuration
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/security_surveillance',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true
    }
  },

  // JWT configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: '24h'
  },

  // Recording configuration
  recording: {
    scheduling: {
      retentionHours: 2, // 2 hours retention as requested
      segmentDuration: 300, // 5 minutes per segment
      maxSegments: 24 // Maximum segments per camera (2 hours)
    },
    storage: {
      local: {
        enabled: true,
        path: './uploads/recordings'
      },
      gridfs: {
        enabled: true,
        bucketName: 'videoRecordings'
      }
    },
    quality: {
      resolution: '1280x720',
      fps: 30,
      videoBitrate: '1000k',
      audioBitrate: '128k',
      videoCodec: 'libx264',
      audioCodec: 'aac'
    }
  },

  // Camera configuration
  camera: {
    defaultSettings: {
      recordingSettings: {
        enabled: true,
        schedule: '24/7',
        retention: 2, // 2 hours
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      analytics: {
        enabled: true,
        features: {
          faceDetection: true,
          objectDetection: true,
          motionTracking: true,
          crowdAnalysis: true,
          violence: true
        }
      }
    }
  },

  // Security configuration
  security: {
    bcryptRounds: 12,
    sessionTimeout: 24 * 60 * 60 * 1000, // 24 hours
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000 // 15 minutes
  },

  // Email configuration
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  },

  // File upload configuration
  upload: {
    maxFileSize: 100 * 1024 * 1024, // 100MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'video/webm'],
    uploadPath: './uploads'
  },

  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: './logs/app.log',
    maxSize: '10m',
    maxFiles: 5
  },

  // Development configuration
  development: {
    debug: process.env.NODE_ENV === 'development',
    cors: {
      origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
      credentials: true
    }
  }
}; 