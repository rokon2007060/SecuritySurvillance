require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const expressWs = require('express-ws');
const http = require('http');
const dotenv = require('dotenv');
const mlService = require('./services/ml_service');
const Anomaly = require('./models/Anomaly');
const NotificationService = require('./services/notification_service');
const User = require('./models/User');
const Camera = require('./models/Camera');
const AnomalyLog = require('./models/AnomalyLog');
const path = require('path');
const fs = require('fs');

// Load environment variables
dotenv.config();

// Create Express app and enable WebSockets
const app = express();
const server = http.createServer(app);
expressWs(app, server);

// Setup request logging
const logDirectory = path.join(__dirname, 'logs');
// Ensure log directory exists
if (!fs.existsSync(logDirectory)) {
  fs.mkdirSync(logDirectory);
}

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.log('MongoDB Connection Error:', err));

// Function to find users assigned to a camera
async function findUsersForCamera(cameraId, severityLevel) {
  try {
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      console.log(`Camera not found: ${cameraId}`);
      return [];
    }
    
    // Query different users based on severity
    let userQuery = { status: 'active' };
    
    if (severityLevel === 'high' || severityLevel === 'critical') {
      // For high severity, include admins and users assigned to this camera
      userQuery.$or = [
        { role: 'admin' },
        { role: 'security_officer' },
        { 'cameraAssignments.camera': cameraId }
      ];
    } else if (severityLevel === 'medium') {
      // For medium severity, only notify directly assigned users
      userQuery.$or = [
        { role: 'security_officer' },
        { 'cameraAssignments.camera': cameraId }
      ];
    } else {
      // For low severity, only notify operators assigned to this camera
      userQuery.$or = [
        { role: 'security_officer', 'preferences.alertMinSeverity': 'low' },
        { role: 'operator', 'cameraAssignments.camera': cameraId }
      ];
    }
    
    const users = await User.find(userQuery);
    return users;
  } catch (error) {
    console.error('Error finding users for camera:', error);
    return [];
  }
}

// WebSocket route for video feed
app.ws('/ws/video-feed', (ws, req) => {
  console.log('New WebSocket connection established');
  
  ws.send(JSON.stringify({
    type: 'connection_established',
    message: 'WebSocket connection established successfully'
  }));
  
  // Keep track of frames for this connection
  let frameCount = 0;
  let cameraInfo = null;
  let processingInProgress = false;
  let lastProcessTime = Date.now();
  const minProcessInterval = 1000; // Minimum 1 second between processing
  let errorCount = 0;
  
  // Heartbeat to keep connection alive
  const heartbeatInterval = setInterval(() => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({
        type: 'ping',
        timestamp: new Date().toISOString()
      }));
    }
  }, 30000); // Every 30 seconds
  
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      
      // Store camera info when received
      if (message.type === 'camera_info') {
        cameraInfo = {
          id: message.cameraId,
          name: message.cameraName,
          location: message.cameraLocation,
          zoneId: message.zoneId || null
        };
        console.log('Received camera info:', cameraInfo);
        
        // Reset error count when camera info is received
        errorCount = 0;
        
        // Send acknowledgment back to client
        ws.send(JSON.stringify({
          type: 'camera_info_received',
          cameraId: cameraInfo.id
        }));
        
        return;
      }
      
      // Handle heartbeat
      if (message.type === 'heartbeat' || message.type === 'pong') {
        ws.send(JSON.stringify({
          type: 'heartbeat_ack',
          timestamp: new Date().toISOString()
        }));
        return;
      }
      
      if (message.type === 'frame') {
        // Process every frame for the ML model's frame buffer
        frameCount++;
        
        // Skip processing if too many errors occurred
        if (errorCount > 5) {
          console.log(`Skipping processing due to error threshold (${errorCount} errors)`);
          // Periodically reset error count to allow retry
          if (frameCount % 50 === 0) {
            errorCount = 0;
          }
          return;
        }
        
        // Rate limiting - Skip processing if another request is in progress or if last process was too recent
        const now = Date.now();
        if (processingInProgress || (now - lastProcessTime < minProcessInterval)) {
          return;
        }
        
        try {
          console.log(`Processing video frame #${frameCount} from camera ${(cameraInfo && cameraInfo.id) || message.cameraId}`);
          processingInProgress = true;
          
          // Send frame to ML service with camera ID for proper frame buffering
          const result = await mlService.detectAnomaly(
            message.frame, 
            (cameraInfo && cameraInfo.id) || message.cameraId || "unknown"
          );
          
          // Update last process time and release lock
          lastProcessTime = Date.now();
          processingInProgress = false;
          
          // Check for errors in result
          if (result.type === 'error') {
            console.error(`ML processing error: ${result.metadata?.message}`);
            errorCount++;
            
            // Send error message to client
            ws.send(JSON.stringify({
              type: 'processing_error',
              error: result.metadata?.message || 'Unknown processing error',
              errorCount,
              timestamp: new Date().toISOString()
            }));
            return;
          }
          
          // Reset error count on successful processing
          errorCount = 0;
          
          // If this is a 'buffering' state, send status update
          if (result.type === 'buffering') {
            ws.send(JSON.stringify({
              type: 'processing_status',
              status: 'buffering',
              frames: result.metadata?.buffer_size || 0,
              maxFrames: result.metadata?.max_buffer || 16,
              timestamp: new Date().toISOString()
            }));
            return;
          }
          
          // If anomaly detected, create record and notify
          if (result.is_anomaly) {
            console.log(`ANOMALY DETECTED! Type: ${result.type}, Confidence: ${result.confidence}, Severity: ${result.severity_level}`);
            
            try {
              // Create anomaly record with enhanced data
              const anomaly = new Anomaly({
                cameraId: (cameraInfo && cameraInfo.id) || message.cameraId || "unknown",
                zoneId: (cameraInfo && cameraInfo.zoneId) || message.zoneId || null,
                type: result.type || 'violence',
                eventType: result.event_type || 'violence',
                confidence: result.confidence,
                severityLevel: result.severity_level || 'medium',
                boundingBox: result.bounding_box || null,
                frameData: message.frame,
                location: (cameraInfo && cameraInfo.location) || message.cameraLocation || 'Unknown',
                cameraName: (cameraInfo && cameraInfo.name) || message.cameraName || 'Unknown Camera',
                status: 'new',
                reviewed: false,
                timestamp: new Date()
              });
              
              await anomaly.save();
              console.log('Anomaly saved with ID:', anomaly._id);
              
              // Create an anomaly log entry
              const anomalyLog = new AnomalyLog({
                anomalyId: anomaly._id,
                userId: null, // System generated
                action: 'create',
                details: {
                  type: result.type,
                  confidence: result.confidence,
                  severityLevel: result.severity_level,
                  location: anomaly.location,
                  cameraName: anomaly.cameraName
                },
                timestamp: new Date()
              });
              
              await anomalyLog.save();
              
              // Find users who should be notified
              const usersToNotify = await findUsersForCamera(
                anomaly.cameraId, 
                result.severity_level
              );
              
              console.log(`Found ${usersToNotify.length} users to notify about anomaly`);
              
              // Send notification to each user based on their preferences
              try {
                if (result.severity_level === 'high' || result.severity_level === 'critical' || result.severity_level === 'medium') {
                  for (const user of usersToNotify) {
                    await NotificationService.sendAnomalyAlertToUser(anomaly, user);
                  }
                }
              } catch (notificationError) {
                console.error('Error sending notification:', notificationError);
              }
              
              // Send result back to client with bounding box for zooming
              ws.send(JSON.stringify({
                type: 'anomaly_detected',
                data: {
                  id: anomaly._id.toString(),
                  confidence: result.confidence,
                  type: result.type,
                  eventType: result.event_type,
                  severityLevel: result.severity_level,
                  boundingBox: result.bounding_box,
                  timestamp: anomaly.timestamp.toISOString(),
                  metadata: result.metadata || {}
                }
              }));
              
              // If auto-tracking is enabled for PTZ cameras, trigger it
              try {
                if (result.bounding_box) {
                  const camera = await Camera.findById(anomaly.cameraId);
                  if (camera && camera.type === 'ptz_camera' && 
                      camera.settings.ptz && camera.settings.ptz.enabled && 
                      camera.settings.ptz.autoTrack) {
                    
                    // Get frame dimensions from settings if available
                    const frameWidth = camera.streamConfig.resolution.width || 1280;
                    const frameHeight = camera.streamConfig.resolution.height || 720;
                    
                    // Import the PTZ controller
                    const ptzController = require('./controllers/ptzController').ptzController;
                    
                    // Track the anomaly
                    await ptzController.trackAnomaly(
                      anomaly.cameraId, 
                      result.bounding_box,
                      frameWidth,
                      frameHeight
                    );
                    
                    console.log(`Auto-tracking enabled for camera ${camera.name}, tracking anomaly`);
                  }
                }
              } catch (trackingError) {
                console.error('Error in auto-tracking:', trackingError);
              }
            } catch (dbError) {
              console.error('Error saving anomaly:', dbError);
              
              // Even if saving fails, still send alert to the client
              ws.send(JSON.stringify({
                type: 'anomaly_detected',
                data: {
                  confidence: result.confidence,
                  type: result.type,
                  eventType: result.event_type,
                  severityLevel: result.severity_level,
                  boundingBox: result.bounding_box,
                  timestamp: new Date().toISOString()
                }
              }));
            }
          }
        } catch (error) {
          console.error('Error calling ML service:', error);
          processingInProgress = false;
          errorCount++;
          
          // Send error status to client
          ws.send(JSON.stringify({
            type: 'processing_error',
            error: error.message || 'Unknown ML service error',
            errorCount,
            timestamp: new Date().toISOString()
          }));
        }
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
      errorCount++;
    }
  });

  ws.on('close', (code, reason) => {
    console.log(`WebSocket connection closed with code ${code}: ${reason || 'No reason'}`);
    clearInterval(heartbeatInterval);
  });
});

// Health-check WebSocket endpoint for testing connectivity
app.ws('/api/health-check', (ws, req) => {
  console.log('Health check WebSocket connection established');
  
  ws.send(JSON.stringify({
    type: 'health_check_response',
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'WebSocket server is healthy'
  }));
  
  // Close the connection immediately after health check
  setTimeout(() => {
    ws.close(1000, 'Health check complete');
  }, 100);
  
  ws.on('error', (error) => {
    console.log('Health check WebSocket error:', error);
  });
});

// Add a REST API health check endpoint as well
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'security-surveillance-backend',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Import routes
const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');
const dashboardRoutes = require('./routes/dashboard');
const anomalyRoutes = require('./routes/anomalies');
const cameraRoutes = require('./routes/cameras');
const adminRoutes = require('./routes/admin');
const reportingRoutes = require('./routes/reporting');
const securityRoutes = require('./routes/security');
const gatekeeperRoutes = require('./routes/gatekeeper');
const notificationRoutes = require('./routes/notifications');
const messageRoutes = require('./routes/messages');
const ptzRoutes = require('./routes/ptz');

// Import new enhanced routes
const userManagementRoutes = require('./routes/user-management');
const cameraManagementRoutes = require('./routes/camera-management');
const settingsRoutes = require('./routes/settings');
const activityRoutes = require('./routes/activity');

// Import activity logger middleware
const ActivityLogger = require('./services/activity_logger');

// API logging middleware for authenticated routes
app.use('/api', (req, res, next) => {
  if (req.user) {
    ActivityLogger.createApiLogger({
      excludePaths: ['/api/auth/login', '/api/auth/refresh'],
      excludeBody: true
    })(req, res, next);
  } else {
    next();
  }
});

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/anomalies', anomalyRoutes);
app.use('/api/cameras', cameraRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reporting', reportingRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/gatekeeper', gatekeeperRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/ptz', ptzRoutes);

// Use new enhanced routes
app.use('/api/user-management', userManagementRoutes);
app.use('/api/camera-management', cameraManagementRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/activity', activityRoutes);

// Test endpoint for ML service
app.post('/api/test-detection', async (req, res) => {
  try {
    const result = await mlService.testDetection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve static frontend files in production
if (process.env.NODE_ENV === 'production') {
  // Set static folder
  app.use(express.static('frontend/build'));

  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, '../frontend', 'build', 'index.html'));
  });
}

// Define PORT
const PORT = process.env.PORT || 5000;

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Server error', message: err.message });
});

// Start Server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 