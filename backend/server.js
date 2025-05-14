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

// Load environment variables
dotenv.config();

const app = express();
expressWs(app);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.log('MongoDB Connection Error:', err));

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
  
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);
      
      // Store camera info when received
      if (message.type === 'camera_info') {
        cameraInfo = {
          id: message.cameraId,
          name: message.cameraName,
          location: message.cameraLocation
        };
        console.log('Received camera info:', cameraInfo);
        return;
      }
      
      if (message.type === 'frame') {
        // Only process every 8th frame to reduce load
        frameCount++;
        if (frameCount % 8 !== 0) return;
        
        try {
          console.log('Processing video frame #', frameCount);
          
          // Send frame to ML service
          console.log('Sending frame to ML service');
          const result = await mlService.detectAnomaly(message.frame);
          
          // If anomaly detected, create record and notify
          if (result.is_anomaly) {
            console.log(`ANOMALY DETECTED! Type: ${result.type}, Confidence: ${result.confidence}, Severity: ${result.severity_level}`);
            
            try {
              // Create anomaly record with enhanced data
              const anomaly = new Anomaly({
                cameraId: (cameraInfo && cameraInfo.id) || message.cameraId || "unknown",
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
              
              // Send notification based on severity
              try {
                // Only send notification for medium and high severity
                if (result.severity_level === 'high' || result.severity_level === 'medium') {
                  await NotificationService.sendAnomalyAlert(anomaly);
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
                  timestamp: anomaly.timestamp.toISOString()
                }
              }));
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
        }
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  });

  ws.on('close', (code, reason) => {
    console.log(`WebSocket connection closed with code ${code}: ${reason || 'No reason'}`);
  });
});

// Import routes
const authRoutes = require('./routes/auth');
const cameraRoutes = require('./routes/cameras');
const anomalyRoutes = require('./routes/anomalies');
const notificationRoutes = require('./routes/notifications');
const dashboardRoutes = require('./routes/dashboard');
const apiRoutes = require('./routes/api');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/cameras', cameraRoutes);
app.use('/api/anomalies', anomalyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api', apiRoutes);

// In server.js - Add a test endpoint
app.post('/api/test-detection', async (req, res) => {
  try {
    const result = await mlService.testDetection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Define PORT
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 