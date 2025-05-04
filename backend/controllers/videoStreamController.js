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
      throw new Error('Invalid stream URL');
    }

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

    // Pipe the output to WebSocket
    command.pipe(ws, { end: true });

    // Store the stream
    activeStreams.set(camera._id.toString(), {
      command,
      ws,
      type: 'ip_camera'
    });

    // Handle errors
    command.on('error', (err) => {
      console.error(`IP camera stream error for camera ${camera._id}:`, err);
      ws.close();
      activeStreams.delete(camera._id.toString());
    });

    // Handle end
    command.on('end', () => {
      console.log(`IP camera stream ended for camera ${camera._id}`);
      ws.close();
      activeStreams.delete(camera._id.toString());
    });

  } catch (error) {
    console.error(`Error starting IP camera stream for camera ${camera._id}:`, error);
    ws.close();
  }
};

// Function to stop a stream
const stopStream = (cameraId) => {
  const stream = activeStreams.get(cameraId);
  if (stream) {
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
      ws.close();
      return;
    }

    // Stop any existing stream for this camera
    stopStream(cameraId);

    // Start appropriate stream based on camera type
    if (camera.type === 'webcam') {
      startWebcamStream(cameraId, ws);
    } else if (camera.type === 'ip_camera') {
      startIPCameraStream(camera, ws);
    }

    // Handle WebSocket close
    ws.on('close', () => {
      stopStream(cameraId);
    });

  } catch (error) {
    console.error(`Error handling stream for camera ${cameraId}:`, error);
    ws.close();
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