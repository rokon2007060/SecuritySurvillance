/**
 * Continuous Recording Service
 * 
 * Implements professional DVR/NVR-style continuous recording:
 * - Single growing files per camera per time period
 * - Automatic file rollover (hourly/daily)
 * - MongoDB indexing for fast playback queries
 * - No gaps between recordings
 */

const mongoose = require('mongoose');
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const Camera = require('../models/Camera');
const VideoRecording = require('../models/VideoRecording');
const config = require('../config/config');

/**
 * Continuous Recording Service
 * 
 * Implements professional DVR/NVR-style continuous recording:
 * - Single growing files per camera per time period
 * - Automatic file rollover (hourly/daily)
 * - MongoDB indexing for fast playback queries
 * - No gaps between recordings
 */

const activeRecordings = new Map();
const ROLL_OVER_HOURS = 2; // New file every 2 hours (as requested)
const RETENTION_HOURS = 2; // Keep recordings for 2 hours

/**
 * Get camera stream URL
 */
const getCameraStreamUrl = (camera) => {
  if (camera.ipAddress) {
    return camera.ipAddress;
  }
  return `http://localhost:5000/api/camera-management/${camera._id}/webcam`;
};

/**
 * Start continuous recording for a camera
 */
const startContinuousRecording = async (cameraId, options = {}) => {
  try {
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      throw new Error(`Camera not found: ${cameraId}`);
    }

    if (camera.status !== 'active') {
      throw new Error(`Camera ${cameraId} is not active`);
    }

    // Stop any existing recording for this camera
    await stopContinuousRecording(cameraId);

    console.log(`🎥 Starting continuous recording for camera ${cameraId}`);

    // Create recording directory - convert ObjectId to string
    const cameraIdString = cameraId.toString();
    const baseDir = path.join(__dirname, '../uploads/recordings', cameraIdString);
    fs.mkdirSync(baseDir, { recursive: true });

    // Recording configuration
    const recordingConfig = {
      format: 'mp4',
      resolution: '1280x720',
      fps: 30,
      videoCodec: 'libx264',
      audioCodec: 'aac',
      videoBitrate: '1000k',
      audioBitrate: '128k',
      ...options
    };

    // Create filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `continuous_${timestamp}.mp4`;
    const filePath = path.join(baseDir, fileName);

    // FFmpeg command for continuous recording
    const command = ffmpeg()
      .input(getCameraStreamUrl(camera))
      .inputOptions([
        '-rtsp_transport', 'tcp',
        '-re',
        '-stream_loop', '-1' // Loop input if it ends
      ])
      .videoCodec(recordingConfig.videoCodec)
      .audioCodec(recordingConfig.audioCodec)
      .size(recordingConfig.resolution)
      .fps(recordingConfig.fps)
      .videoBitrate(recordingConfig.videoBitrate)
      .audioBitrate(recordingConfig.audioBitrate)
      .outputOptions([
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-movflags', 'frag_keyframe+empty_moov',
        '-f', 'mp4'
      ])
      .output(filePath);

    // Create recording session
    const session = {
      cameraId,
      command,
      filePath,
      baseDir,
      startTime: new Date(),
      isRecording: true,
      error: null,
      rolloverTimer: null,
      config: recordingConfig
    };

    activeRecordings.set(cameraId, session);

    // Event handlers
    command.on('start', () => {
      console.log(`✅ Continuous recording started for camera ${cameraId}`);
      console.log(`📁 Recording to: ${filePath}`);
    });

    command.on('error', (err) => {
      console.error(`❌ Recording error for camera ${cameraId}:`, err);
      session.error = err.message;
      session.isRecording = false;
      activeRecordings.delete(cameraId);
    });

    command.on('end', () => {
      console.log(`⏹️ Continuous recording ended for camera ${cameraId}`);
      session.isRecording = false;
      activeRecordings.delete(cameraId);
    });

    // Start FFmpeg
    command.run();

    // Save recording info to database
    const recording = new VideoRecording({
      cameraId,
      startTime: session.startTime,
      endTime: null, // Will be set when recording stops
      duration: 0, // Will be calculated when recording stops
      size: 0, // Will be calculated when recording stops
      format: recordingConfig.format,
      resolution: {
        width: parseInt(recordingConfig.resolution.split('x')[0]),
        height: parseInt(recordingConfig.resolution.split('x')[1])
      },
      fps: recordingConfig.fps,
      bitrate: parseInt(recordingConfig.videoBitrate),
      filePath,
      fileId: new mongoose.Types.ObjectId(), // Placeholder
      status: 'recording',
      metadata: {
        motionDetected: false,
        anomalyDetected: false
      }
    });
    
    await recording.save();
    session.recordingId = recording._id;

    // Schedule rollover (new file every X hours)
    session.rolloverTimer = setTimeout(async () => {
      console.log(`🔄 Rolling over continuous recording for camera ${cameraId}`);
      await stopContinuousRecording(cameraId);
      await startContinuousRecording(cameraId, recordingConfig);
    }, ROLL_OVER_HOURS * 60 * 60 * 1000);

    return {
      success: true,
      cameraId,
      filePath,
      startTime: session.startTime,
      recordingId: recording._id
    };

  } catch (error) {
    console.error(`❌ Error starting continuous recording for camera ${cameraId}:`, error);
    throw error;
  }
};

/**
 * Stop continuous recording for a camera
 */
const stopContinuousRecording = async (cameraId) => {
  const session = activeRecordings.get(cameraId);
  if (!session) {
    return { success: true, message: 'No active recording found' };
  }

  console.log(`⏹️ Stopping continuous recording for camera ${cameraId}`);

  // Clear rollover timer
  if (session.rolloverTimer) {
    clearTimeout(session.rolloverTimer);
  }

  // Stop FFmpeg process
  if (session.command) {
    session.command.kill('SIGTERM');
  }

  session.isRecording = false;
  activeRecordings.delete(cameraId);

  // Update recording in database
  if (session.recordingId) {
    try {
      const endTime = new Date();
      const duration = (endTime - session.startTime) / 1000; // Duration in seconds
      
      // Get file size
      let size = 0;
      if (fs.existsSync(session.filePath)) {
        const stats = fs.statSync(session.filePath);
        size = stats.size;
      }

      await VideoRecording.findByIdAndUpdate(session.recordingId, {
        endTime,
        duration,
        size,
        status: 'available'
      });

      console.log(`✅ Recording ${session.recordingId} finalized: ${duration}s, ${size} bytes`);
      } catch (error) {
      console.error(`❌ Error updating recording ${session.recordingId}:`, error);
      }
    }

  return { success: true, message: 'Recording stopped successfully' };
};

/**
 * Get active recording session for a camera
 */
const getRecordingSession = (cameraId) => {
    const session = activeRecordings.get(cameraId);
    if (!session) {
    return null;
  }

  return {
    cameraId: session.cameraId,
    isRecording: session.isRecording,
    startTime: session.startTime,
    filePath: session.filePath,
    error: session.error,
    recordingId: session.recordingId
  };
};

/**
 * Get all active recordings
 */
const getActiveRecordings = () => {
  const recordings = [];
  for (const [cameraId, session] of activeRecordings) {
    recordings.push({
      cameraId,
      isRecording: session.isRecording,
      startTime: session.startTime,
      filePath: session.filePath,
      error: session.error
    });
  }
  return recordings;
};

/**
 * Initialize continuous recordings for all active cameras
 */
const initializeContinuousRecordings = async () => {
  try {
    console.log('🎥 Initializing continuous recordings for all active cameras...');
    
    const activeCameras = await Camera.find({ status: 'active' });
    console.log(`📹 Found ${activeCameras.length} active cameras`);

    for (const camera of activeCameras) {
      try {
        await startContinuousRecording(camera._id);
        console.log(`✅ Started continuous recording for camera: ${camera.name}`);
      } catch (error) {
        console.error(`❌ Failed to start recording for camera ${camera.name}:`, error);
      }
    }

    console.log('🎥 Continuous recording initialization complete');
  } catch (error) {
    console.error('❌ Error initializing continuous recordings:', error);
  }
};

/**
 * Clean up old recordings based on retention policy
 */
const cleanupOldRecordings = async () => {
  try {
    const cutoffTime = new Date(Date.now() - (RETENTION_HOURS * 60 * 60 * 1000));

    // Find old recordings
    const oldRecordings = await VideoRecording.find({
      startTime: { $lt: cutoffTime },
      status: 'available'
    });

    console.log(`🗑️ Found ${oldRecordings.length} old recordings to clean up`);

    for (const recording of oldRecordings) {
      try {
        // Delete local file if exists
        if (recording.filePath && fs.existsSync(recording.filePath)) {
          fs.unlinkSync(recording.filePath);
          console.log(`🗑️ Deleted file: ${recording.filePath}`);
        }

        // Delete recording record
        await VideoRecording.findByIdAndDelete(recording._id);
        console.log(`🗑️ Deleted recording record: ${recording._id}`);
      } catch (error) {
        console.error(`❌ Error deleting old recording ${recording._id}:`, error);
      }
    }

    console.log(`✅ Cleanup complete: ${oldRecordings.length} recordings removed`);
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  }
};

/**
 * Shutdown all recordings
 */
const shutdown = () => {
  console.log('🛑 Shutting down all continuous recordings...');
  
  for (const [cameraId, session] of activeRecordings) {
    try {
      stopContinuousRecording(cameraId);
    } catch (error) {
      console.error(`❌ Error stopping recording for camera ${cameraId}:`, error);
    }
  }
  
  console.log('✅ All recordings stopped');
};

// Set up periodic cleanup
setInterval(cleanupOldRecordings, 30 * 60 * 1000); // Run cleanup every 30 minutes

module.exports = {
  startContinuousRecording,
  stopContinuousRecording,
  getRecordingSession,
  getActiveRecordings,
  initializeContinuousRecordings,
  cleanupOldRecordings,
  shutdown
}; 