const Camera = require('../models/Camera');
const ffmpeg = require('fluent-ffmpeg');
const WebSocket = require('ws');
const { spawn } = require('child_process');
const VideoRecordingController = require('./videoRecordingController');
const User = require('../models/User'); // Added for authentication

// Store active streams
const activeStreams = new Map();

// Function to start a webcam stream
const startWebcamStream = (cameraId, ws) => {
  try {
    // Use ffmpeg to capture webcam feed
    const command = ffmpeg()
      .input('/dev/video0') // Default webcam device
      .inputFormat('v4l2')
      .videoCodec('libx264')
      .size('1280x720')
      .fps(30)
      .format('flv')
      .outputOptions([
        '-preset ultrafast',
        '-tune zerolatency',
        '-g 30',
        '-b:v 1000k',
        '-maxrate 1000k',
        '-bufsize 2000k'
      ]);

    // Pipe the output to WebSocket
    command.pipe(ws, { end: true });

    // Store the stream
    activeStreams.set(cameraId, {
      command,
      ws,
      type: 'webcam'
    });

    // Handle errors
    command.on('error', (err) => {
      console.error(`Webcam stream error for camera ${cameraId}:`, err);
      ws.close();
      activeStreams.delete(cameraId);
      
      // Stop recording if stream fails
      VideoRecordingController.stopRecording(cameraId).catch(err => {
        console.error(`Error stopping recording after stream failure for camera ${cameraId}:`, err);
      });
    });

    // Handle end
    command.on('end', () => {
      console.log(`Webcam stream ended for camera ${cameraId}`);
      ws.close();
      activeStreams.delete(cameraId);
      
      // Stop recording when stream ends
      VideoRecordingController.stopRecording(cameraId).catch(err => {
        console.error(`Error stopping recording after stream end for camera ${cameraId}:`, err);
      });
    });

  } catch (error) {
    console.error(`Error starting webcam stream for camera ${cameraId}:`, error);
    ws.close();
  }
};

// Function to start an IP camera stream
const startIPCameraStream = (camera, ws) => {
  try {
    const streamUrl = camera.getStreamUrl();
    if (!streamUrl) {
      // Send error message to client before closing
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: 'Invalid stream URL configuration',
        canFallback: true
      }));
      ws.close(4000, 'Invalid stream URL');
      return;
    }

    console.log(`Starting IP camera stream for ${camera._id} with URL: ${streamUrl}`);

    // Use ffmpeg to stream from IP camera
    const command = ffmpeg()
      .input(streamUrl)
      .videoCodec('libx264')
      .size('1280x720')
      .fps(30)
      .format('flv')
      .outputOptions([
        '-preset ultrafast',
        '-tune zerolatency',
        '-g 30',
        '-b:v 1000k',
        '-maxrate 1000k',
        '-bufsize 2000k'
      ]);

    // Set a timeout to detect if the stream fails to start
    const startTimeout = setTimeout(() => {
      console.log(`IP camera stream startup timeout for camera ${camera._id}`);
      command.kill('SIGKILL');
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: 'Camera stream startup timeout - camera may not be accessible',
        canFallback: true
      }));
      ws.close(4000, 'Stream startup timeout');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording if stream fails to start
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after stream timeout for camera ${camera._id}:`, err);
      });
    }, 10000); // 10 second timeout

    // Pipe the output to WebSocket
    command.pipe(ws, { end: true });

    // Store the stream
    activeStreams.set(camera._id.toString(), {
      command,
      ws,
      type: 'ip_camera',
      timeout: startTimeout
    });

    // Handle successful start
    command.on('start', (commandLine) => {
      console.log(`IP camera stream started for ${camera._id}: ${commandLine}`);
      clearTimeout(startTimeout);
      
      // Send success message to client
      ws.send(JSON.stringify({
        type: 'stream_started',
        cameraId: camera._id,
        streamType: 'ip_camera'
      }));
    });

    // Handle errors
    command.on('error', (err) => {
      console.error(`IP camera stream error for camera ${camera._id}:`, err);
      clearTimeout(startTimeout);
      
      // Send error message to client before closing
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: `IP camera not accessible: ${err.message}`,
        canFallback: true
      }));
      
      ws.close(4000, 'IP camera stream failed');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording if stream fails
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after stream error for camera ${camera._id}:`, err);
      });
    });

    // Handle end
    command.on('end', () => {
      console.log(`IP camera stream ended for camera ${camera._id}`);
      clearTimeout(startTimeout);
      ws.close(1000, 'Stream ended');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording when stream ends
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after stream end for camera ${camera._id}:`, err);
      });
    });

  } catch (error) {
    console.error(`Error starting IP camera stream for camera ${camera._id}:`, error);
    
    // Send error message to client before closing
    ws.send(JSON.stringify({
      type: 'stream_error',
      error: `Failed to start IP camera stream: ${error.message}`,
      canFallback: true
    }));
    
    ws.close(4000, 'Failed to start stream');
  }
};

// Function to start an RTSP camera stream
const startRTSPCameraStream = (camera, ws) => {
  try {
    const streamUrl = camera.getStreamUrl();
    if (!streamUrl) {
      console.log(`❌ No RTSP stream URL configured for camera ${camera._id}`);
      // Send error message to client before closing
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: 'RTSP stream URL not configured',
        canFallback: true
      }));
      ws.close(4000, 'Invalid RTSP URL');
      return;
    }

    console.log(`📺 Starting RTSP camera stream for ${camera._id} with URL: ${streamUrl}`);

    // For RTSP, we need to proxy through FFmpeg since browsers can't handle RTSP directly
    const command = ffmpeg()
      .input(streamUrl)
      .inputOptions([
        '-rtsp_transport', 'tcp',  // Use TCP for RTSP
        '-allowed_media_types', 'video'
      ])
      .videoCodec('libx264')
      .size('1280x720')
      .fps(30)
      .format('flv')
      .outputOptions([
        '-preset ultrafast',
        '-tune zerolatency',
        '-g 30',
        '-b:v 1000k',
        '-maxrate 1000k',
        '-bufsize 2000k',
        '-f flv'
      ]);

    // Set a timeout to detect if the stream fails to start
    const startTimeout = setTimeout(() => {
      console.log(`⏰ RTSP camera stream startup timeout for camera ${camera._id}`);
      command.kill('SIGKILL');
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: 'RTSP camera stream startup timeout - camera may not be accessible',
        canFallback: true
      }));
      ws.close(4000, 'RTSP stream startup timeout');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording if stream fails to start
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after RTSP stream timeout for camera ${camera._id}:`, err);
      });
    }, 15000); // 15 second timeout

    // Pipe the output to WebSocket
    command.pipe(ws, { end: true });

    // Store the stream
    activeStreams.set(camera._id.toString(), {
      command,
      ws,
      type: 'rtsp_camera',
      timeout: startTimeout
    });

    // Handle successful start
    command.on('start', (commandLine) => {
      console.log(`✅ RTSP camera stream started for ${camera._id}`);
      clearTimeout(startTimeout);
      
      // Send success message to client
      ws.send(JSON.stringify({
        type: 'stream_started',
        cameraId: camera._id,
        streamType: 'rtsp_camera'
      }));
    });

    // Handle errors
    command.on('error', (err) => {
      console.error(`❌ RTSP camera stream error for camera ${camera._id}:`, err);
      clearTimeout(startTimeout);
      
      // Send error message to client before closing
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: `RTSP camera not accessible: ${err.message}`,
        canFallback: true
      }));
      
      ws.close(4000, 'RTSP camera stream failed');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording if stream fails
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after RTSP stream error for camera ${camera._id}:`, err);
      });
    });

    // Handle end
    command.on('end', () => {
      console.log(`🔚 RTSP camera stream ended for camera ${camera._id}`);
      clearTimeout(startTimeout);
      ws.close(1000, 'Stream ended');
      activeStreams.delete(camera._id.toString());
      
      // Stop recording when stream ends
      VideoRecordingController.stopRecording(camera._id.toString()).catch(err => {
        console.error(`Error stopping recording after RTSP stream end for camera ${camera._id}:`, err);
      });
    });

  } catch (error) {
    console.error(`❌ Error starting RTSP camera stream for camera ${camera._id}:`, error);
    
    // Send error message to client before closing
    ws.send(JSON.stringify({
      type: 'stream_error',
      error: `Failed to start RTSP camera stream: ${error.message}`,
      canFallback: true
    }));
    
    ws.close(4000, 'Failed to start RTSP stream');
  }
};

// Function to stop a stream
const stopStream = (cameraId) => {
  const stream = activeStreams.get(cameraId);
  if (stream) {
    if (stream.timeout) {
      clearTimeout(stream.timeout);
    }
    stream.command.kill();
    stream.ws.close();
    activeStreams.delete(cameraId);
  }
};

// Handle WebSocket connections
exports.handleStream = async (ws, req) => {
  const cameraId = req.params.cameraId;
  let isAuthenticated = false;
  let user = null;
  
  try {
    console.log(`📡 Handling WebSocket stream request for camera ${cameraId}`);
    
    // Handle authentication via WebSocket messages
    const handleAuth = (data) => {
      try {
        const message = JSON.parse(data);
        
        if (message.type === 'auth' && message.token) {
          // Verify JWT token
          const jwt = require('jsonwebtoken');
          const decoded = jwt.verify(message.token, process.env.JWT_SECRET || 'your-secret-key');
          
          // Get user from database
          User.findById(decoded.user.id).select('-password').then(userDoc => {
            if (!userDoc || userDoc.status !== 'active') {
              ws.send(JSON.stringify({
                type: 'auth_error',
                error: 'Invalid or inactive user'
              }));
              ws.close(4001, 'Authentication failed');
              return;
            }
            
            user = userDoc;
            isAuthenticated = true;
            
            // Send authentication success
            ws.send(JSON.stringify({
              type: 'auth_success',
              user: {
                id: user._id,
                username: user.username,
                role: user.role
              }
            }));
            
            // Now proceed with camera stream setup
            setupCameraStream();
          }).catch(err => {
            console.error('Error finding user:', err);
            ws.send(JSON.stringify({
              type: 'auth_error',
              error: 'User lookup failed'
            }));
            ws.close(4001, 'Authentication failed');
          });
        }
      } catch (error) {
        console.error('Authentication error:', error);
        ws.send(JSON.stringify({
          type: 'auth_error',
          error: 'Invalid authentication token'
        }));
        ws.close(4001, 'Authentication failed');
      }
    };
    
    // Setup camera stream after authentication
    const setupCameraStream = async () => {
      try {
        const camera = await Camera.findById(cameraId);
        if (!camera) {
          console.log(`❌ Camera ${cameraId} not found in database`);
          ws.send(JSON.stringify({
            type: 'stream_error',
            error: 'Camera not found',
            canFallback: false
          }));
          ws.close(4000, 'Camera not found');
          return;
        }

        console.log(`📹 Camera ${cameraId} found - Type: ${camera.type}, Location: ${camera.location}`);

        // Check camera access permissions
        if (user.role !== 'admin') {
          const hasAccess = await user.hasCameraAccess(cameraId, 'view');
          if (!hasAccess) {
            console.log(`❌ User ${user.username} does not have access to camera ${cameraId}`);
            ws.send(JSON.stringify({
              type: 'stream_error',
              error: 'Access denied to this camera',
              canFallback: false
            }));
            ws.close(4003, 'Access denied');
            return;
          }
        }

        // Stop any existing stream for this camera
        stopStream(cameraId);

        // Start recording automatically when camera comes online
        try {
          await VideoRecordingController.startRecording(cameraId);
          console.log(`🎬 Auto-started recording for camera ${cameraId}`);
        } catch (recordingError) {
          console.error(`❌ Failed to auto-start recording for camera ${cameraId}:`, recordingError);
          // Continue with stream even if recording fails
        }

        // Start appropriate stream based on camera type
        if (camera.type === 'webcam') {
          console.log(`🎥 Starting webcam stream for camera ${cameraId}`);
          startWebcamStream(cameraId, ws);
        } else if (camera.type === 'ipcam' || camera.type === 'ip') {
          console.log(`🌐 Starting IP camera stream for camera ${cameraId}`);
          // Handle both 'ipcam' and 'ip' types
          startIPCameraStream(camera, ws);
        } else if (camera.type === 'rtsp') {
          console.log(`📺 Starting RTSP camera stream for camera ${cameraId}`);
          // Add RTSP support
          startRTSPCameraStream(camera, ws);
        } else {
          console.log(`❌ Unsupported camera type: ${camera.type} for camera ${cameraId}`);
          // Unsupported camera type
          ws.send(JSON.stringify({
            type: 'stream_error',
            error: `Unsupported camera type: ${camera.type}`,
            canFallback: true
          }));
          ws.close(4000, 'Unsupported camera type');
          return;
        }
      } catch (error) {
        console.error(`❌ Error setting up camera stream for camera ${cameraId}:`, error);
        ws.send(JSON.stringify({
          type: 'stream_error',
          error: `Server error: ${error.message}`,
          canFallback: true
        }));
        ws.close(4000, 'Server error');
      }
    };

    // Handle incoming messages (for authentication)
    ws.on('message', (data) => {
      if (!isAuthenticated) {
        handleAuth(data);
      }
    });

    // Handle WebSocket close
    ws.on('close', (code, reason) => {
      console.log(`🔌 WebSocket closed for camera ${cameraId} - Code: ${code}, Reason: ${reason}`);
      stopStream(cameraId);
      
      // Stop recording when WebSocket closes
      VideoRecordingController.stopRecording(cameraId).catch(err => {
        console.error(`Error stopping recording after WebSocket close for camera ${cameraId}:`, err);
      });
    });

    ws.on('error', (error) => {
      console.log(`❌ WebSocket error for camera ${cameraId}:`, error);
      stopStream(cameraId);
      
      // Stop recording when WebSocket errors
      VideoRecordingController.stopRecording(cameraId).catch(err => {
        console.error(`Error stopping recording after WebSocket error for camera ${cameraId}:`, err);
      });
    });

  } catch (error) {
    console.error(`❌ Error handling stream for camera ${cameraId}:`, error);
    
    ws.send(JSON.stringify({
      type: 'stream_error',
      error: `Server error: ${error.message}`,
      canFallback: true
    }));
    
    ws.close(4000, 'Server error');
  }
};

// Get list of active streams
exports.getActiveStreams = () => {
  return Array.from(activeStreams.keys());
};

// Stop all streams
exports.stopAllStreams = () => {
  activeStreams.forEach((_, cameraId) => {
    stopStream(cameraId);
  });
};

// Debug function to test camera configurations
exports.testCameraConfiguration = async (cameraId) => {
  try {
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return {
        success: false,
        error: 'Camera not found',
        cameraId
      };
    }
    
    const streamUrl = camera.getStreamUrl();
    const result = {
      success: true,
      cameraId: camera._id,
      cameraName: camera.name,
      cameraType: camera.type,
      location: camera.location,
      streamUrl: streamUrl,
      ipAddress: camera.ipAddress,
      streamConfig: camera.streamConfig,
      isOnline: camera.isOnline(),
      lastActive: camera.lastActive,
      activeStreams: exports.getActiveStreams()
    };
    
    // Test specific configurations per camera type
    if (camera.type === 'ipcam' && camera.ipAddress) {
      // For IP cameras, we could try to ping the IP address
      result.notes = `IP Camera configured for ${camera.ipAddress}`;
    } else if (camera.type === 'rtsp' && camera.streamConfig?.url) {
      result.notes = `RTSP Camera configured with URL: ${camera.streamConfig.url}`;
    } else if (camera.type === 'webcam') {
      result.notes = 'Webcam camera - will use local video device';
    } else {
      result.warnings = ['Camera configuration may be incomplete'];
    }
    
    return result;
    
  } catch (error) {
    return {
      success: false,
      error: error.message,
      cameraId
    };
  }
};

// Function to validate WebSocket connection setup
exports.validateWebSocketSetup = () => {
  return {
    activeStreams: exports.getActiveStreams(),
    streamCount: activeStreams.size,
    serverTime: new Date().toISOString(),
    message: 'WebSocket video streaming controller is operational'
  };
}; 