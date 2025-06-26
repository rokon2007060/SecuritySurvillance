const Camera = require('../models/Camera');
const ffmpeg = require('fluent-ffmpeg');
const WebSocket = require('ws');
const { spawn } = require('child_process');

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
    });

    // Handle end
    command.on('end', () => {
      console.log(`Webcam stream ended for camera ${cameraId}`);
      ws.close();
      activeStreams.delete(cameraId);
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
    });

    // Handle end
    command.on('end', () => {
      console.log(`IP camera stream ended for camera ${camera._id}`);
      clearTimeout(startTimeout);
      ws.close(1000, 'Stream ended');
      activeStreams.delete(camera._id.toString());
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
  
  try {
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: 'Camera not found',
        canFallback: false
      }));
      ws.close(4000, 'Camera not found');
      return;
    }

    console.log(`Handling stream for camera ${cameraId} of type ${camera.type}`);

    // Stop any existing stream for this camera
    stopStream(cameraId);

    // Start appropriate stream based on camera type
    if (camera.type === 'webcam') {
      startWebcamStream(cameraId, ws);
    } else if (camera.type === 'ipcam' || camera.type === 'ip') {
      // Handle both 'ipcam' and 'ip' types
      startIPCameraStream(camera, ws);
    } else {
      // Unsupported camera type
      ws.send(JSON.stringify({
        type: 'stream_error',
        error: `Unsupported camera type: ${camera.type}`,
        canFallback: true
      }));
      ws.close(4000, 'Unsupported camera type');
      return;
    }

    // Handle WebSocket close
    ws.on('close', () => {
      console.log(`WebSocket closed for camera ${cameraId}`);
      stopStream(cameraId);
    });

  } catch (error) {
    console.error(`Error handling stream for camera ${cameraId}:`, error);
    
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