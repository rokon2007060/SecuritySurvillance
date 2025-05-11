const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const expressWs = require('express-ws');
const http = require('http');
const dotenv = require('dotenv');
const mlService = require('./services/ml_service');

// Load environment variables
dotenv.config();

const app = express();
expressWs(app);

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection')
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.log('MongoDB Connection Error:', err));

// WebSocket route for video feed
app.ws('/ws/video-feed', (ws, req) => {
  console.log('New WebSocket connection established');
  
  // Set socket timeout to a longer value
  ws._socket.setTimeout(0); // Disable timeout
  
  // Send a confirmation message
  ws.send(JSON.stringify({
    type: 'connection_established',
    message: 'WebSocket connection established successfully'
  }));
  
  // Handle pings with pongs
  const pingInterval = setInterval(() => {
    if (ws.readyState === ws.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
      } catch (e) {
        console.error('Error sending ping', e);
        clearInterval(pingInterval);
      }
    } else {
      clearInterval(pingInterval);
    }
  }, 30000);
  
  ws.on('message', async (data) => {
    try {
      console.log('Received WebSocket message');
      
      const message = JSON.parse(data);
      
      // Handle heartbeats and pongs
      if (message.type === 'heartbeat' || message.type === 'pong') {
        return; // Just acknowledge silently
      }
      
      // Process frames
      if (message.type === 'frame') {
        console.log('Processing video frame');
        
        try {
          // Send frame to ML service
          console.log('Sending frame to ML service');
          const result = await mlService.detectAnomaly(message.frame);
          console.log('ML service response:', result);
          
          // Send result back to client
          ws.send(JSON.stringify({
            type: 'processing_result',
            data: result
          }));
          
          // If anomaly detected, send notification
          if (result.is_anomaly) {
            console.log('ANOMALY DETECTED! Confidence:', result.confidence);
            ws.send(JSON.stringify({
              type: 'anomaly_detected',
              data: {
                confidence: result.confidence,
                anomalyId: Date.now().toString()  // Generate a unique ID
              }
            }));
          }
        } catch (error) {
          console.error('Error calling ML service:', error.message);
          ws.send(JSON.stringify({
            type: 'error',
            message: 'Error processing frame with ML service: ' + error.message
          }));
        }
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  });
  
  // Handle connection close with a specific code
  ws.on('close', (code, reason) => {
    console.log(`WebSocket connection closed with code ${code}: ${reason || 'No reason provided'}`);
    clearInterval(pingInterval);
  });
  
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    clearInterval(pingInterval);
    try {
      ws.close(1011, 'Internal server error');
    } catch (e) {
      console.error('Error closing connection after error', e);
    }
  });
});

// Import routes
const authRoutes = require('./routes/auth');
const cameraRoutes = require('./routes/cameras');
const anomalyRoutes = require('./routes/anomalies');
const notificationRoutes = require('./routes/notifications');
const dashboardRoutes = require('./routes/dashboard');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/cameras', cameraRoutes);
app.use('/api/anomalies', anomalyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Define PORT
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 