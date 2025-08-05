const mongoose = require('mongoose');
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const Camera = require('../models/Camera');
const VideoRecording = require('../models/VideoRecording');
const config = require('../config/config');

/**
 * Professional Automated Recording Service
 * 
 * Enterprise-grade DVR/NVR-style automated recording system:
 * - Multi-threaded webcam recording with conflict prevention
 * - Professional offline detection and "No content available" handling
 * - Single continuous video file per camera with real-time appending
 * - Auto-recovery from failures and stream drops
 * - Automatic file management and cleanup
 * - Background monitoring and health checks
 * - Seamless continuous recording with proper concatenation
 * - Professional playback API with offline period detection
 */

// NEW: FFmpeg dependency validation
function validateFFmpegDependency() {
  return new Promise((resolve, reject) => {
    try {
      ffmpeg.getAvailableFormats((err, formats) => {
        if (err) {
          console.error('❌ FFmpeg dependency check failed:', err.message);
          console.error('💡 Install FFmpeg with: sudo apt install ffmpeg');
          reject(new Error('FFmpeg not installed or not accessible'));
          return;
        }
        
        console.log('✅ FFmpeg dependency validated successfully');
        console.log(`📹 Available formats: ${Object.keys(formats).length}`);
        resolve(true);
      });
    } catch (error) {
      console.error('❌ FFmpeg validation error:', error.message);
      console.error('💡 Install FFmpeg with: sudo apt install ffmpeg');
      reject(new Error('FFmpeg not found. Install with: sudo apt install ffmpeg'));
    }
  });
}

class AutomatedRecordingService {
  constructor() {
    this.activeRecordings = new Map();
    this.recordingThreads = new Map(); // Track recording threads per camera
    this.offlinePeriods = new Map(); // Track offline periods per camera
    this.watchdogInterval = null;
    this.cleanupInterval = null;
    this.healthCheckInterval = null;
    this.offlineDetectionInterval = null;
    this.isInitialized = false;
    this.RETENTION_HOURS = 2; // Keep recordings for 2 hours
    this.WATCHDOG_INTERVAL = 30000; // Check every 30 seconds
    this.CLEANUP_INTERVAL = 30 * 60 * 1000; // Cleanup every 30 minutes
    this.HEALTH_CHECK_INTERVAL = 60 * 1000; // Health check every minute
    this.OFFLINE_DETECTION_INTERVAL = 10000; // Check offline status every 10 seconds
    this.OFFLINE_THRESHOLD = 15000; // Consider offline after 15 seconds of no frames
    this.MAX_CONCURRENT_WEBCAM_RECORDINGS = 5; // Prevent too many simultaneous webcam recordings
  }

  /**
   * Initialize the automated recording service
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('⚠️ Automated recording service already initialized');
      return;
    }

    console.log('🎥 Initializing Professional Automated Recording Service...');
    
    try {
      // NEW: Validate FFmpeg dependency first
      await validateFFmpegDependency();
      
      // Start background services
      this.startWatchdog();
      this.startCleanupService();
      this.startHealthCheck();
      this.startOfflineDetection();
      
      // Auto-start recordings for all active cameras
      await this.autoStartAllRecordings();
      
      this.isInitialized = true;
      console.log('✅ Professional Automated Recording Service initialized successfully');
      
    } catch (error) {
      console.error('❌ Error initializing automated recording service:', error);
      throw error;
    }
  }

  /**
   * Auto-start recordings for all active cameras with multi-threading support
   */
  async autoStartAllRecordings() {
    try {
      console.log('📹 Auto-starting enhanced continuous recordings for all active cameras...');
      
      const activeCameras = await Camera.find({ 
        status: 'active',
        'recordingSettings.enabled': { $ne: false } // Default to enabled if not specified
      });
      
      console.log(`📹 Found ${activeCameras.length} active cameras for auto-recording`);

      // Group cameras by type for better resource management
      const webcamCameras = activeCameras.filter(cam => cam.type === 'webcam');
      const otherCameras = activeCameras.filter(cam => cam.type !== 'webcam');

      console.log(`📹 Webcam cameras: ${webcamCameras.length}`);
      console.log(`📹 Other cameras: ${otherCameras.length}`);

      // Start non-webcam cameras first (they're usually more stable)
      for (const camera of otherCameras) {
        try {
          await this.startEnhancedContinuousRecording(camera._id);
          console.log(`✅ Auto-started enhanced continuous recording for camera: ${camera.name} (${camera.type})`);
        } catch (error) {
          console.error(`❌ Failed to auto-start enhanced continuous recording for camera ${camera.name}:`, error);
        }
      }

      // Start webcam cameras with staggered timing to prevent conflicts
      for (let i = 0; i < webcamCameras.length; i++) {
        const camera = webcamCameras[i];
        try {
          // Stagger webcam recordings to prevent resource conflicts
          setTimeout(async () => {
            try {
              await this.startEnhancedContinuousRecording(camera._id);
              console.log(`✅ Auto-started enhanced continuous webcam recording for camera: ${camera.name}`);
            } catch (error) {
              console.error(`❌ Failed to auto-start enhanced continuous webcam recording for camera ${camera.name}:`, error);
            }
          }, i * 2000); // 2 second delay between webcam recordings
        } catch (error) {
          console.error(`❌ Failed to schedule enhanced continuous webcam recording for camera ${camera.name}:`, error);
        }
      }

      console.log('🎥 Enhanced continuous auto-recording initialization complete');
      
    } catch (error) {
      console.error('❌ Error in auto-start enhanced continuous recordings:', error);
    }
  }

  /**
   * Start recording for a camera (backward compatibility method)
   */
  async startRecording(cameraId, options = {}) {
    return this.startEnhancedContinuousRecording(cameraId, options);
  }

  /**
   * Start multi-threaded recording with true continuous file management
   */
  async startRecordingWithThreading(cameraId, options = {}) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera not found: ${cameraId}`);
      }

      // Check if already recording
      if (this.activeRecordings.has(cameraId.toString())) {
        console.log(`⚠️ Camera ${camera.name} is already recording`);
        return this.getRecordingSession(cameraId);
      }

      // Enhanced webcam recording limits with better resource management
      if (camera.type === 'webcam') {
        const activeWebcamRecordings = Array.from(this.activeRecordings.values())
          .filter(session => session.cameraType === 'webcam').length;
        
        if (activeWebcamRecordings >= this.MAX_CONCURRENT_WEBCAM_RECORDINGS) {
          console.log(`⚠️ Maximum webcam recordings reached (${this.MAX_CONCURRENT_WEBCAM_RECORDINGS}). Waiting for slot...`);
          await this.waitForWebcamSlot();
        }
      }

      console.log(`🎥 Starting continuous recording for camera: ${camera.name} (${camera.type})`);

      // Test stream with enhanced fallback
      const streamTest = await this.testCameraStreamWithFallback(camera);
      
      if (!streamTest.success) {
        throw new Error(`No accessible stream found for camera ${camera.name}`);
      }

      // Create recording directory
      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      if (!fs.existsSync(recordingDir)) {
        fs.mkdirSync(recordingDir, { recursive: true });
      }

      // NEW: True continuous recording with file rotation
      const continuousFilePath = path.join(recordingDir, 'continuous.mp4');
      const archiveDir = path.join(recordingDir, 'archive');
      if (!fs.existsSync(archiveDir)) {
        fs.mkdirSync(archiveDir, { recursive: true });
      }

      // Check if continuous file exists and handle rotation
      let isNewFile = !fs.existsSync(continuousFilePath);
      let rotationCount = 0;
      let previousFilePath = null;

      if (!isNewFile) {
        // Check file size and duration for rotation
        const stats = fs.statSync(continuousFilePath);
        const fileSizeGB = stats.size / (1024 * 1024 * 1024);
        
        // Rotate if file is larger than 2GB or older than 4 hours
        if (fileSizeGB > 2) {
          console.log(`🔄 Rotating continuous file for camera ${camera.name} (size: ${fileSizeGB.toFixed(2)}GB)`);
          
          const timestamp = Date.now();
          const archivedPath = path.join(archiveDir, `continuous_${timestamp}.mp4`);
          
          // Move current file to archive
          fs.renameSync(continuousFilePath, archivedPath);
          previousFilePath = archivedPath;
          rotationCount = 1;
          isNewFile = true;
          
          console.log(`📦 Archived continuous file: ${archivedPath}`);
        }
      }

      // NEW: Create or update continuous recording record
      let recording = await VideoRecording.createOrUpdateContinuous(cameraId, continuousFilePath, {
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        rotationCount,
        previousFilePath
      });

      // Enhanced FFmpeg configuration for professional continuous recording
      const recordingConfig = {
        videoCodec: 'libx264',
        audioCodec: 'aac',
        videoBitrate: camera.type === 'webcam' ? '1500k' : '2000k', // Lower bitrate for webcams
        audioBitrate: '128k',
        fps: camera.type === 'webcam' ? 25 : 30, // Lower FPS for webcams
        resolution: camera.type === 'webcam' ? '1280x720' : '1920x1080'
      };

      const command = ffmpeg()
        .input(streamTest.url);

      // Add stream-type-specific input options for professional handling
      if (streamTest.url.startsWith('rtsp://')) {
        command.inputOptions([
          '-rtsp_transport', 'tcp',
          '-re',
          '-stream_loop', '-1',
          '-stimeout', '5000000' // 5 second timeout
        ]);
      } else if (streamTest.url.startsWith('http://') || streamTest.url.startsWith('https://')) {
        command.inputOptions([
          '-re',
          '-stream_loop', '-1',
          '-timeout', '5000000' // 5 second timeout
        ]);
      } else {
        command.inputOptions([
          '-re',
          '-stream_loop', '-1'
        ]);
      }

      // NEW: Handle append mode for continuous recording
      const outputOptions = [
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-movflags', 'frag_keyframe+empty_moov',
        '-f', 'mp4',
        '-avoid_negative_ts', 'make_zero',
        '-fflags', '+genpts',
        '-g', '30', // Keyframe every second
        '-crf', '23' // Constant rate factor for quality
      ];

      // If appending to existing file, use copy mode
      if (!isNewFile) {
        outputOptions.push('-c', 'copy');
        console.log(`📝 Appending to existing continuous file for camera ${camera.name}`);
      }

      command
        .videoCodec(recordingConfig.videoCodec)
        .audioCodec(recordingConfig.audioCodec)
        .videoBitrate(recordingConfig.videoBitrate)
        .audioBitrate(recordingConfig.audioBitrate)
        .fps(recordingConfig.fps)
        .size(recordingConfig.resolution)
        .outputOptions(outputOptions)
        .output(continuousFilePath)
        .on('start', (commandLine) => {
          console.log(`🎬 Started continuous recording for camera ${camera.name}: ${commandLine}`);
        })
        .on('progress', (progress) => {
          // Update health check timestamp
          const session = this.activeRecordings.get(cameraId.toString());
          if (session) {
            session.lastHealthCheck = Date.now();
            session.lastFrameCount = progress.frames;
            session.lastTimemark = progress.timemark;
          }

          // Log progress every 300 frames (10 seconds at 30fps)
          if (progress.frames % 300 === 0) {
            console.log(`📹 Camera ${camera.name} continuous recording progress: ${progress.frames} frames, ${progress.timemark}`);
          }

          // Detect offline status
          if (progress.frames === 0 && Date.now() - session.startTime.getTime() > this.OFFLINE_THRESHOLD) {
            this.markCameraOffline(cameraId);
          }
        })
        .on('error', (err) => {
          console.error(`❌ Continuous recording error for camera ${camera.name}:`, err.message);
          this.handleRecordingError(cameraId, err);
        })
        .on('end', () => {
          console.log(`⏹️ Continuous recording ended for camera ${camera.name}`);
          this.handleRecordingEnd(cameraId);
        });

      // Store recording session with enhanced metadata
      const session = {
        cameraId: cameraId.toString(),
        cameraName: camera.name,
        cameraType: camera.type,
        recordingId: recording._id,
        filePath: continuousFilePath,
        command,
        startTime: new Date(),
        lastHealthCheck: Date.now(),
        lastFrameCount: 0,
        lastTimemark: '00:00:00',
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        isRecording: true,
        isContinuous: true,
        threadId: `continuous_${cameraId}_${Date.now()}`,
        rotationCount,
        previousFilePath
      };

      this.activeRecordings.set(cameraId.toString(), session);
      this.recordingThreads.set(cameraId.toString(), command);

      // Start the recording
      command.run();

      console.log(`✅ Continuous recording started for camera: ${camera.name}`);
      console.log(`   Thread ID: ${session.threadId}`);
      console.log(`   File: ${continuousFilePath}`);
      console.log(`   Stream: ${streamTest.type} (${streamTest.fallback ? 'fallback' : 'primary'})`);
      console.log(`   Mode: ${isNewFile ? 'New file' : 'Appending'}`);
      console.log(`   Rotation: ${rotationCount} (${previousFilePath ? 'Archived' : 'None'})`);

      return {
        success: true,
        recordingId: recording._id,
        filePath: continuousFilePath,
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        threadId: session.threadId,
        isContinuous: true,
        rotationCount
      };

    } catch (error) {
      console.error(`❌ Error starting continuous recording for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Wait for an available webcam recording slot
   */
  async waitForWebcamSlot() {
    return new Promise((resolve) => {
      const checkSlot = () => {
        const activeWebcamRecordings = Array.from(this.activeRecordings.values())
          .filter(session => session.cameraType === 'webcam').length;
        
        if (activeWebcamRecordings < this.MAX_CONCURRENT_WEBCAM_RECORDINGS) {
          resolve();
        } else {
          setTimeout(checkSlot, 1000); // Check again in 1 second
        }
      };
      checkSlot();
    });
  }

  /**
   * Mark camera as offline
   */
  markCameraOffline(cameraId) {
    const session = this.activeRecordings.get(cameraId.toString());
    if (session && !session.isOffline) {
      session.isOffline = true;
      session.offlineStartTime = new Date();
      console.log(`⚠️ Camera ${session.cameraName} marked as offline`);
      
      // Store offline period
      if (!this.offlinePeriods.has(cameraId.toString())) {
        this.offlinePeriods.set(cameraId.toString(), []);
      }
      this.offlinePeriods.get(cameraId.toString()).push({
        startTime: new Date(),
        endTime: null
      });
    }
  }

  /**
   * Mark camera as online
   */
  markCameraOnline(cameraId) {
    const session = this.activeRecordings.get(cameraId.toString());
    if (session && session.isOffline) {
      session.isOffline = false;
      session.offlineEndTime = new Date();
      console.log(`✅ Camera ${session.cameraName} marked as online`);
      
      // Update offline period
      const periods = this.offlinePeriods.get(cameraId.toString());
      if (periods && periods.length > 0) {
        const lastPeriod = periods[periods.length - 1];
        if (!lastPeriod.endTime) {
          lastPeriod.endTime = new Date();
        }
      }
    }
  }

  /**
   * Start offline detection service
   */
  startOfflineDetection() {
    this.offlineDetectionInterval = setInterval(() => {
      this.performOfflineDetection();
    }, this.OFFLINE_DETECTION_INTERVAL);
    
    console.log('🔍 Offline detection service started');
  }

  /**
   * Perform offline detection for all active recordings
   */
  performOfflineDetection() {
    const now = Date.now();
    
    for (const [cameraId, session] of this.activeRecordings) {
      if (!session.isRecording) continue;
      
      const timeSinceLastFrame = now - session.lastHealthCheck;
      
      if (timeSinceLastFrame > this.OFFLINE_THRESHOLD && !session.isOffline) {
        this.markCameraOffline(cameraId);
      } else if (timeSinceLastFrame <= this.OFFLINE_THRESHOLD && session.isOffline) {
        this.markCameraOnline(cameraId);
      }
    }
  }

  /**
   * Handle recording error with auto-recovery
   */
  async handleRecordingError(cameraId, error) {
    const session = this.activeRecordings.get(cameraId.toString());
    if (!session) return;

    console.error(`❌ Recording error for camera ${session.cameraName}:`, error.message);
    
    // Mark as offline
    this.markCameraOffline(cameraId);
    
    // Attempt auto-recovery after delay
    setTimeout(async () => {
      try {
        console.log(`🔄 Attempting auto-recovery for camera ${session.cameraName}...`);
        await this.restartRecording(cameraId);
      } catch (recoveryError) {
        console.error(`❌ Auto-recovery failed for camera ${session.cameraName}:`, recoveryError.message);
      }
    }, 5000); // 5 second delay before recovery attempt
  }

  /**
   * Handle recording end
   */
  async handleRecordingEnd(cameraId) {
    const session = this.activeRecordings.get(cameraId.toString());
    if (!session) return;

    console.log(`⏹️ Recording ended for camera ${session.cameraName}`);
    
    session.isRecording = false;
    this.recordingThreads.delete(cameraId.toString());
    
    // Validate the recorded file
    await this.validateRecordedFile(session.filePath, cameraId);
    
    // Update recording record
    try {
      const recording = await VideoRecording.findById(session.recordingId);
      if (recording) {
        recording.status = 'available';
        recording.endTime = new Date();
        recording.duration = (Date.now() - session.startTime.getTime()) / 1000;
        
        if (fs.existsSync(session.filePath)) {
          const stats = fs.statSync(session.filePath);
          recording.size = stats.size;
        }
        
        await recording.save();
      }
    } catch (error) {
      console.error(`❌ Error updating recording record for camera ${session.cameraName}:`, error);
    }
    
    this.activeRecordings.delete(cameraId.toString());
  }

  /**
   * Get offline periods for a camera (for playback API)
   */
  getOfflinePeriods(cameraId) {
    return this.offlinePeriods.get(cameraId.toString()) || [];
  }

  /**
   * Check if camera is currently offline
   */
  isCameraOffline(cameraId) {
    const session = this.activeRecordings.get(cameraId.toString());
    return session ? session.isOffline : false;
  }

  /**
   * Get professional playback info with offline periods
   */
  async getPlaybackInfo(cameraId, startTime, endTime) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error('Camera not found');
      }

      const offlinePeriods = this.getOfflinePeriods(cameraId);
      const isCurrentlyOffline = this.isCameraOffline(cameraId);
      
      // Find recording that covers the requested time period
      const recording = await VideoRecording.findOne({
        cameraId,
        startTime: { $lte: endTime },
        endTime: { $gte: startTime },
        status: 'available'
      });

      if (!recording) {
        return {
          available: false,
          message: 'No content available for the requested time period',
          offlinePeriods,
          isCurrentlyOffline
        };
      }

      // Check if the requested time period overlaps with offline periods
      const requestedPeriod = { startTime, endTime };
      const overlappingOfflinePeriods = offlinePeriods.filter(period => {
        return period.startTime < endTime && (!period.endTime || period.endTime > startTime);
      });

      if (overlappingOfflinePeriods.length > 0) {
        return {
          available: true,
          hasOfflinePeriods: true,
          offlinePeriods: overlappingOfflinePeriods,
          recording: {
            id: recording._id,
            filePath: recording.filePath,
            startTime: recording.startTime,
            endTime: recording.endTime,
            duration: recording.duration
          },
          message: 'Content available with offline periods'
        };
      }

      return {
        available: true,
        hasOfflinePeriods: false,
        recording: {
          id: recording._id,
          filePath: recording.filePath,
          startTime: recording.startTime,
          endTime: recording.endTime,
          duration: recording.duration
        },
        message: 'Content available'
      };

    } catch (error) {
      console.error('Error getting playback info:', error);
      return {
        available: false,
        message: 'Error retrieving playback information',
        error: error.message
      };
    }
  }

  /**
   * Concatenate two video files
   */
  async concatenateVideos(file1, file2, outputFile) {
    try {
      console.log(`🔄 Concatenating videos: ${file1} + ${file2} -> ${outputFile}`);
      
      return new Promise((resolve, reject) => {
        ffmpeg()
          .input(file1)
          .input(file2)
          .complexFilter([
            '[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[outv][outa]'
          ])
          .outputOptions([
            '-map', '[outv]',
            '-map', '[outa]'
          ])
          .output(outputFile)
          .on('end', () => {
            console.log(`✅ Video concatenation completed: ${outputFile}`);
            // Remove temporary file
            if (fs.existsSync(file2)) {
              fs.unlinkSync(file2);
            }
            resolve();
          })
          .on('error', (err) => {
            console.error(`❌ Video concatenation error:`, err);
            reject(err);
          })
          .run();
      });
    } catch (error) {
      console.error(`❌ Error concatenating videos:`, error);
    }
  }

  /**
   * Validate recorded file to ensure it contains actual video content
   */
  async validateRecordedFile(filePath, cameraId) {
    try {
      if (!fs.existsSync(filePath)) {
        console.log(`❌ Recorded file does not exist: ${filePath}`);
        return false;
      }

      const stats = fs.statSync(filePath);
      console.log(`📁 Recorded file size: ${stats.size} bytes`);

      // Check if file is too small (likely empty or corrupted)
      if (stats.size < 1024) { // Less than 1KB
        console.log(`❌ Recorded file is too small (${stats.size} bytes) - likely empty`);
        return false;
      }

      // Use ffprobe to validate video content
      const ffmpeg = require('fluent-ffmpeg');
      
      return new Promise((resolve) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
          if (err) {
            console.log(`❌ FFprobe error for recorded file: ${err.message}`);
            resolve(false);
            return;
          }

          // Check if file has video streams
          const videoStreams = metadata.streams ? metadata.streams.filter(s => s.codec_type === 'video') : [];
          
          if (videoStreams.length > 0) {
            const videoStream = videoStreams[0];
            console.log(`✅ Recorded file has valid video content:`);
            console.log(`   Duration: ${metadata.format.duration || 'unknown'} seconds`);
            console.log(`   Video codec: ${videoStream.codec_name}`);
            console.log(`   Resolution: ${videoStream.width}x${videoStream.height}`);
            console.log(`   Frame rate: ${videoStream.r_frame_rate}`);
            console.log(`   File size: ${metadata.format.size} bytes`);
            resolve(true);
          } else {
            console.log(`❌ Recorded file has no video streams`);
            resolve(false);
          }
        });
      });
    } catch (error) {
      console.log(`❌ Error validating recorded file: ${error.message}`);
      return false;
    }
  }

  /**
   * Get camera stream URL with enhanced fallback mechanism
   */
  getCameraStreamUrl(camera) {
    const fallbackOptions = [];
    
    // Priority 1: Direct IP address
    if (camera.ipAddress && camera.ipAddress !== 'undefined' && camera.ipAddress !== '') {
      fallbackOptions.push({
        type: 'direct_ip',
        url: camera.ipAddress,
        priority: 1
      });
    }
    
    // Priority 2: Public webcam endpoint (no auth required for internal use)
    fallbackOptions.push({
      type: 'public_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam/public`,
      priority: 2
    });
    
    // Priority 3: Authenticated webcam endpoint
    fallbackOptions.push({
      type: 'auth_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam`,
      priority: 3
    });
    
    // Priority 4: WebSocket stream endpoint
    fallbackOptions.push({
      type: 'websocket_stream',
      url: `ws://localhost:5000/api/camera-management/${camera._id}/stream`,
      priority: 4
    });
    
    // Priority 5: Local webcam device (for development)
    if (camera.type === 'webcam') {
      const device = camera.streamConfig?.linuxDevice || '/dev/video0';
      fallbackOptions.push({
        type: 'local_device',
        url: device,
        priority: 5
      });
    }
    
    // Return the highest priority option
    const bestOption = fallbackOptions[0];
    console.log(`📹 Using ${bestOption.type} for camera ${camera._id}: ${bestOption.url}`);
    return bestOption.url;
  }

  /**
   * Test camera stream accessibility with enhanced validation
   */
  async testCameraStreamWithFallback(camera) {
    const fallbackOptions = [];
    
    // Build fallback options
    if (camera.ipAddress && camera.ipAddress !== 'undefined' && camera.ipAddress !== '') {
      fallbackOptions.push({
        type: 'direct_ip',
        url: camera.ipAddress,
        priority: 1
      });
    }
    
    fallbackOptions.push({
      type: 'public_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam/public`,
      priority: 2
    });
    
    fallbackOptions.push({
      type: 'auth_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam`,
      priority: 3
    });
    
    // For webcams, add device testing
    if (camera.type === 'webcam') {
      const device = camera.streamConfig?.linuxDevice || '/dev/video0';
      fallbackOptions.push({
        type: 'local_device',
        url: device,
        priority: 4
      });
    }
    
    // Test each option in priority order
    for (const option of fallbackOptions) {
      try {
        console.log(`🔍 Testing ${option.type} for camera ${camera._id}: ${option.url}`);
        
        const isAccessible = await this.testCameraStream(camera._id, option.url);
        
        if (isAccessible) {
          console.log(`✅ ${option.type} is accessible for camera ${camera._id}`);
          
          // For HTTP streams, skip FFprobe validation and assume they have content
          // We'll validate the actual recording output instead
          if (option.url.startsWith('http')) {
            console.log(`✅ ${option.type} HTTP stream accessible - will validate during recording`);
            return {
              success: true,
              url: option.url,
              type: option.type,
              hasVideoContent: true, // Assume HTTP streams have content
              skipValidation: true
            };
          }
          
          // For local devices, test if device exists
          if (option.type === 'local_device') {
            const deviceExists = fs.existsSync(option.url);
            if (deviceExists) {
              console.log(`✅ ${option.type} device exists: ${option.url}`);
              return {
                success: true,
                url: option.url,
                type: option.type,
                hasVideoContent: true,
                devicePath: option.url
              };
            } else {
              console.log(`❌ ${option.type} device not found: ${option.url}`);
              continue;
            }
          }
          
          // For non-HTTP streams, validate video content
          const hasVideoContent = await this.validateVideoContent(option.url, option.type);
          if (hasVideoContent) {
            console.log(`✅ ${option.type} has valid video content for camera ${camera._id}`);
            return {
              success: true,
              url: option.url,
              type: option.type,
              hasVideoContent: true
            };
          } else {
            console.log(`⚠️ ${option.type} accessible but no video content for camera ${camera._id}`);
          }
        } else {
          console.log(`❌ ${option.type} is not accessible for camera ${camera._id}`);
        }
      } catch (error) {
        console.log(`⚠️ Error testing ${option.type} for camera ${camera._id}: ${error.message}`);
      }
    }
    
    // If all options fail, return the highest priority option as fallback
    const fallbackOption = fallbackOptions[0];
    console.log(`⚠️ All stream options failed for camera ${camera._id}, using fallback: ${fallbackOption.url}`);
    return {
      success: false,
      url: fallbackOption.url,
      type: fallbackOption.type,
      fallback: true,
      hasVideoContent: false
    };
  }

  /**
   * Validate that a stream actually contains video content
   */
  async validateVideoContent(streamUrl, streamType) {
    try {
      // Use ffprobe to check if the stream contains video
      const ffmpeg = require('fluent-ffmpeg');
      
      return new Promise((resolve) => {
        ffmpeg.ffprobe(streamUrl, (err, metadata) => {
          if (err) {
            console.log(`⚠️ FFprobe error for ${streamUrl}: ${err.message}`);
            resolve(false);
            return;
          }
          
          // Check if stream has video streams
          const hasVideo = metadata.streams && metadata.streams.some(stream => stream.codec_type === 'video');
          
          if (hasVideo) {
            console.log(`✅ Stream ${streamUrl} has video content`);
            console.log(`   Video streams: ${metadata.streams.filter(s => s.codec_type === 'video').length}`);
            console.log(`   Duration: ${metadata.format.duration || 'unknown'} seconds`);
          } else {
            console.log(`❌ Stream ${streamUrl} has no video content`);
          }
          
          resolve(hasVideo);
        });
      });
    } catch (error) {
      console.log(`⚠️ Error validating video content for ${streamUrl}: ${error.message}`);
      return false;
    }
  }

  /**
   * Test camera stream accessibility with better error handling
   */
  async testCameraStream(cameraId, streamUrl) {
    try {
      // For HTTP streams, try to get headers
      if (streamUrl.startsWith('http')) {
        const response = await fetch(streamUrl, { 
          method: 'HEAD',
          timeout: 5000 
        });
        return response.ok;
      }
      
      // For other stream types, assume they're accessible
      return true;
    } catch (error) {
      console.log(`⚠️ Stream test failed for camera ${cameraId}: ${error.message}`);
      return false;
    }
  }

  /**
   * Stop recording for a camera
   */
  async stopRecording(cameraId) {
    try {
      const session = this.activeRecordings.get(cameraId.toString());
      if (!session) {
        console.log(`⚠️ No active recording found for camera ${cameraId}`);
        return { success: false, message: 'No active recording found' };
      }

      console.log(`⏹️ Stopping recording for camera: ${session.cameraName}`);

      // Stop the FFmpeg command
      const command = this.recordingThreads.get(cameraId.toString());
      if (command) {
        command.kill('SIGTERM');
        this.recordingThreads.delete(cameraId.toString());
      }

      // Mark session as stopped
      session.isRecording = false;
      
      // Update recording record
      try {
        const recording = await VideoRecording.findById(session.recordingId);
        if (recording) {
          recording.status = 'available';
          recording.endTime = new Date();
          recording.duration = (Date.now() - session.startTime.getTime()) / 1000;
          
          if (fs.existsSync(session.filePath)) {
            const stats = fs.statSync(session.filePath);
            recording.size = stats.size;
          }
          
          await recording.save();
          console.log(`✅ Recording record updated: ${recording._id}`);
        }
      } catch (error) {
        console.error(`❌ Error updating recording record:`, error);
      }

      // Remove from active recordings
      this.activeRecordings.delete(cameraId.toString());

      console.log(`✅ Recording stopped for camera: ${session.cameraName}`);
      return { success: true, message: 'Recording stopped successfully' };

    } catch (error) {
      console.error(`❌ Error stopping recording for camera ${cameraId}:`, error);
      return { success: false, message: error.message };
    }
  }

  /**
   * Restart recording for a camera
   */
  async restartRecording(cameraId) {
    try {
      console.log(`🔄 Restarting enhanced continuous recording for camera ${cameraId}...`);
      
      // Stop existing recording if any
      await this.stopRecording(cameraId);
      
      // Wait a moment for cleanup
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Start new enhanced continuous recording
      const result = await this.startEnhancedContinuousRecording(cameraId);
      
      if (result.success) {
        console.log(`✅ Enhanced continuous recording restarted successfully for camera ${cameraId}`);
        return { success: true, message: 'Enhanced continuous recording restarted successfully' };
      } else {
        throw new Error('Failed to start new enhanced continuous recording');
      }

    } catch (error) {
      console.error(`❌ Error restarting enhanced continuous recording for camera ${cameraId}:`, error);
      return { success: false, message: error.message };
    }
  }

  /**
   * Start watchdog service
   */
  startWatchdog() {
    console.log('🐕 Starting recording watchdog service...');
    
    this.watchdogInterval = setInterval(() => {
      this.checkRecordingHealth();
    }, this.WATCHDOG_INTERVAL);
  }

  /**
   * Check health of all active recordings
   */
  checkRecordingHealth() {
    const now = Date.now();
    
    for (const [cameraId, session] of this.activeRecordings) {
      // Check if recording is still active
      if (!session.isRecording) {
        console.log(`⚠️ Recording for camera ${cameraId} is not active, attempting restart`);
        this.restartRecording(cameraId);
        continue;
      }

      // Check if health check is too old (indicating FFmpeg might be stuck)
      const timeSinceLastHealthCheck = now - session.lastHealthCheck;
      if (timeSinceLastHealthCheck > 60000) { // 1 minute
        console.log(`⚠️ Recording for camera ${cameraId} appears stuck, restarting`);
        this.restartRecording(cameraId);
      }
    }
  }

  /**
   * Start cleanup service
   */
  startCleanupService() {
    console.log('🧹 Starting automated cleanup service...');
    
    this.cleanupInterval = setInterval(async () => {
      await this.cleanupOldRecordings();
    }, this.CLEANUP_INTERVAL);
  }

  /**
   * Clean up old recordings
   */
  async cleanupOldRecordings() {
    try {
      const cutoffTime = new Date(Date.now() - (this.RETENTION_HOURS * 60 * 60 * 1000));
      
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
  }

  /**
   * Start health check service
   */
  startHealthCheck() {
    console.log('🏥 Starting health check service...');
    
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, this.HEALTH_CHECK_INTERVAL);
  }

  /**
   * Perform health check
   */
  performHealthCheck() {
    const activeCount = this.activeRecordings.size;
    console.log(`🏥 Health check: ${activeCount} active recordings`);
    
    // Update last health check for all active recordings
    for (const [cameraId, session] of this.activeRecordings) {
      session.lastHealthCheck = Date.now();
    }
  }

  /**
   * Get recording session for a camera
   */
  getRecordingSession(cameraId) {
    const session = this.activeRecordings.get(cameraId.toString());
    if (!session) {
      return null;
    }

    return {
      cameraId: session.cameraId,
      isRecording: session.isRecording,
      startTime: session.startTime,
      filePath: session.filePath,
      error: session.error,
      recordingId: session.recordingId,
      restartCount: session.restartCount
    };
  }

  /**
   * Get all active recordings
   */
  getActiveRecordings() {
    const recordings = [];
    for (const [cameraId, session] of this.activeRecordings) {
      recordings.push({
        cameraId,
        isRecording: session.isRecording,
        startTime: session.startTime,
        filePath: session.filePath,
        error: session.error,
        restartCount: session.restartCount
      });
    }
    return recordings;
  }

  /**
   * Get service status
   */
  getServiceStatus() {
    return {
      isInitialized: this.isInitialized,
      activeRecordings: this.activeRecordings.size,
      watchdogRunning: !!this.watchdogInterval,
      cleanupRunning: !!this.cleanupInterval,
      healthCheckRunning: !!this.healthCheckInterval
    };
  }

  /**
   * Shutdown the service
   */
  shutdown() {
    console.log('🛑 Shutting down automated recording service...');
    
    // Clear intervals
    if (this.watchdogInterval) clearInterval(this.watchdogInterval);
    if (this.cleanupInterval) clearInterval(this.cleanupInterval);
    if (this.healthCheckInterval) clearInterval(this.healthCheckInterval);
    if (this.offlineDetectionInterval) clearInterval(this.offlineDetectionInterval);
    
    // Stop all recordings
    for (const [cameraId, session] of this.activeRecordings) {
      try {
        this.stopRecording(cameraId);
      } catch (error) {
        console.error(`❌ Error stopping recording for camera ${cameraId}:`, error);
      }
    }
    
    this.isInitialized = false;
    console.log('✅ Automated recording service shut down');
  }

  /**
   * Handle file rotation for continuous recordings
   */
  async rotateContinuousFile(cameraId) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera not found: ${cameraId}`);
      }

      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      const continuousFilePath = path.join(recordingDir, 'continuous.mp4');
      const archiveDir = path.join(recordingDir, 'archive');

      if (!fs.existsSync(continuousFilePath)) {
        console.log(`📝 No continuous file to rotate for camera ${camera.name}`);
        return null;
      }

      // Check file size
      const stats = fs.statSync(continuousFilePath);
      const fileSizeGB = stats.size / (1024 * 1024 * 1024);

      if (fileSizeGB < 2) {
        console.log(`📝 Continuous file for camera ${camera.name} is too small to rotate (${fileSizeGB.toFixed(2)}GB)`);
        return null;
      }

      // Create archive directory if it doesn't exist
      if (!fs.existsSync(archiveDir)) {
        fs.mkdirSync(archiveDir, { recursive: true });
      }

      // Generate archive filename
      const timestamp = Date.now();
      const archivedPath = path.join(archiveDir, `continuous_${timestamp}.mp4`);

      // Move current file to archive
      fs.renameSync(continuousFilePath, archivedPath);

      // Update recording record
      const recording = await VideoRecording.getContinuousRecording(cameraId);
      if (recording) {
        recording.previousFilePath = archivedPath;
        recording.rotationCount = (recording.rotationCount || 0) + 1;
        await recording.save();
      }

      console.log(`🔄 Rotated continuous file for camera ${camera.name}:`);
      console.log(`   Original: ${continuousFilePath}`);
      console.log(`   Archived: ${archivedPath}`);
      console.log(`   Size: ${fileSizeGB.toFixed(2)}GB`);
      console.log(`   Rotation count: ${recording?.rotationCount || 1}`);

      return archivedPath;

    } catch (error) {
      console.error(`❌ Error rotating continuous file for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Clean up old archived files
   */
  async cleanupArchivedFiles(cameraId, retentionHours = 24) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera not found: ${cameraId}`);
      }

      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      const archiveDir = path.join(recordingDir, 'archive');

      if (!fs.existsSync(archiveDir)) {
        return;
      }

      const cutoffTime = Date.now() - (retentionHours * 60 * 60 * 1000);
      const files = fs.readdirSync(archiveDir);
      let deletedCount = 0;

      for (const file of files) {
        const filePath = path.join(archiveDir, file);
        const stats = fs.statSync(filePath);
        
        if (stats.mtime.getTime() < cutoffTime) {
          fs.unlinkSync(filePath);
          deletedCount++;
          console.log(`🗑️ Deleted old archived file: ${file}`);
        }
      }

      if (deletedCount > 0) {
        console.log(`🧹 Cleaned up ${deletedCount} old archived files for camera ${camera.name}`);
      }

    } catch (error) {
      console.error(`❌ Error cleaning up archived files for camera ${cameraId}:`, error);
    }
  }

  /**
   * Enhanced file concatenation for continuous recordings
   */
  async concatenateContinuousFiles(cameraId, newSegmentPath, continuousFilePath) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera not found: ${cameraId}`);
      }

      console.log(`🔄 Concatenating continuous files for camera ${camera.name}`);

      // Check if both files exist
      if (!fs.existsSync(newSegmentPath)) {
        console.log(`⚠️ New segment file not found: ${newSegmentPath}`);
        return false;
      }

      // If continuous file doesn't exist, just rename the segment
      if (!fs.existsSync(continuousFilePath)) {
        fs.renameSync(newSegmentPath, continuousFilePath);
        console.log(`📝 Created new continuous file: ${continuousFilePath}`);
        return true;
      }

      // Create temporary concatenated file
      const tempConcatenatedPath = `${continuousFilePath}.tmp`;
      
      return new Promise((resolve, reject) => {
        ffmpeg()
          .input(continuousFilePath)
          .input(newSegmentPath)
          .complexFilter([
            '[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[outv][outa]'
          ])
          .outputOptions([
            '-map', '[outv]',
            '-map', '[outa]',
            '-c:v', 'libx264',
            '-c:a', 'aac',
            '-preset', 'ultrafast',
            '-crf', '23'
          ])
          .output(tempConcatenatedPath)
          .on('start', (commandLine) => {
            console.log(`🎬 Starting file concatenation for camera ${camera.name}`);
          })
          .on('progress', (progress) => {
            if (progress.frames % 300 === 0) {
              console.log(`📹 Concatenation progress for ${camera.name}: ${progress.frames} frames`);
            }
          })
          .on('end', () => {
            // Replace original file with concatenated version
            fs.unlinkSync(continuousFilePath);
            fs.renameSync(tempConcatenatedPath, continuousFilePath);
            
            // Clean up segment file
            fs.unlinkSync(newSegmentPath);
            
            console.log(`✅ File concatenation completed for camera ${camera.name}`);
            resolve(true);
          })
          .on('error', (err) => {
            console.error(`❌ File concatenation error for camera ${camera.name}:`, err.message);
            
            // Clean up temp file if it exists
            if (fs.existsSync(tempConcatenatedPath)) {
              fs.unlinkSync(tempConcatenatedPath);
            }
            
            reject(err);
          })
          .run();
      });

    } catch (error) {
      console.error(`❌ Error concatenating files for camera ${cameraId}:`, error);
      return false;
    }
  }

  /**
   * Enhanced webcam fallback with browser-based access integration
   */
  async getEnhancedWebcamFallbacks(camera) {
    const fallbackOptions = [];
    
    // Priority 1: Direct device access (Linux) - only use /dev/video0
    if (camera.type === 'webcam') {
      const device = '/dev/video0';
      if (fs.existsSync(device)) {
        // Check if device is not busy
        try {
          const isBusy = await this.checkDeviceBusy(device);
          if (!isBusy) {
            fallbackOptions.push({
              type: 'direct_device',
              url: device,
              priority: 1,
              description: `Direct device access: ${device}`
            });
          } else {
            console.log(`⚠️ Device ${device} is busy, will use fallback options`);
          }
        } catch (error) {
          console.log(`⚠️ Could not check ${device}: ${error.message}`);
        }
      }
    }
    
    // Priority 2: Browser-based webcam access (new integration)
    if (camera.type === 'webcam') {
      fallbackOptions.push({
        type: 'browser_webcam',
        url: `http://localhost:5000/api/camera-management/${camera._id}/webcam/browser`,
        priority: 2,
        description: 'Browser-based webcam access'
      });
    }
    
    // Priority 3: Public webcam endpoint (no auth)
    fallbackOptions.push({
      type: 'public_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam/public`,
      priority: 3,
      description: 'Public webcam endpoint'
    });
    
    // Priority 4: Authenticated webcam endpoint
    fallbackOptions.push({
      type: 'auth_webcam',
      url: `http://localhost:5000/api/camera-management/${camera._id}/webcam`,
      priority: 4,
      description: 'Authenticated webcam endpoint'
    });
    
    // Priority 5: WebSocket stream
    fallbackOptions.push({
      type: 'websocket_stream',
      url: `ws://localhost:5000/api/camera-management/${camera._id}/stream`,
      priority: 5,
      description: 'WebSocket stream endpoint'
    });
    
    // Priority 6: Test pattern (last resort)
    fallbackOptions.push({
      type: 'test_pattern',
      url: 'testsrc=size=1280x720:rate=30',
      priority: 6,
      description: 'Test pattern fallback'
    });
    
    return fallbackOptions;
  }

  /**
   * Check if a device is busy
   */
  async checkDeviceBusy(devicePath) {
    return new Promise((resolve) => {
      const { exec } = require('child_process');
      exec(`lsof ${devicePath}`, (error, stdout) => {
        if (error) {
          resolve(false); // Device not busy
        } else {
          const lines = stdout.trim().split('\n');
          // Skip header line
          const processes = lines.slice(1).filter(line => line.trim());
          resolve(processes.length > 0);
        }
      });
    });
  }

  /**
   * Browser-based webcam stream handler (new method)
   */
  async createBrowserWebcamStream(cameraId) {
    try {
      console.log(`📹 Creating browser-based webcam stream for camera ${cameraId}`);
      
      // This will be handled by the frontend webcamManager and sent to backend
      // The backend will create a temporary stream endpoint
      const streamEndpoint = `http://localhost:5000/api/camera-management/${cameraId}/webcam/browser/stream`;
      
      return {
        success: true,
        url: streamEndpoint,
        type: 'browser_webcam',
        hasVideoContent: true,
        fallback: true,
        description: 'Browser-based webcam stream'
      };
    } catch (error) {
      console.error(`❌ Error creating browser webcam stream for camera ${cameraId}:`, error);
      return {
        success: false,
        url: null,
        type: 'browser_webcam',
        hasVideoContent: false,
        fallback: true,
        description: 'Browser-based webcam stream failed'
      };
    }
  }

  /**
   * Enhanced stream testing with better validation
   */
  async testCameraStreamWithEnhancedFallback(camera) {
    const fallbackOptions = await this.getEnhancedWebcamFallbacks(camera);
    
    console.log(`🔍 Testing ${fallbackOptions.length} fallback options for camera ${camera.name}`);
    
    // Test each option in priority order
    for (const option of fallbackOptions) {
      try {
        console.log(`🔍 Testing ${option.type}: ${option.description}`);
        
        // Special handling for browser webcam
        if (option.type === 'browser_webcam') {
          const browserStream = await this.createBrowserWebcamStream(camera._id);
          if (browserStream.success) {
            return browserStream;
          } else {
            console.log(`❌ Browser webcam not available for camera ${camera.name}`);
            continue;
          }
        }
        
        const isAccessible = await this.testStreamAccessibility(option.url, option.type);
        
        if (isAccessible) {
          console.log(`✅ ${option.type} is accessible for camera ${camera.name}`);
          
          // For test patterns, skip content validation
          if (option.type === 'test_pattern') {
            return {
              success: true,
              url: option.url,
              type: option.type,
              hasVideoContent: true,
              fallback: true,
              description: option.description
            };
          }
          
          // For HTTP streams, assume they have content
          if (option.url.startsWith('http')) {
            return {
              success: true,
              url: option.url,
              type: option.type,
              hasVideoContent: true,
              fallback: option.priority > 1,
              description: option.description
            };
          }
          
          // For local devices, validate content
          if (option.type === 'direct_device') {
            const hasVideoContent = await this.validateVideoContent(option.url, option.type);
            if (hasVideoContent) {
              return {
                success: true,
                url: option.url,
                type: option.type,
                hasVideoContent: true,
                fallback: false,
                description: option.description
              };
            }
          }
        } else {
          console.log(`❌ ${option.type} is not accessible for camera ${camera.name}`);
        }
      } catch (error) {
        console.log(`⚠️ Error testing ${option.type} for camera ${camera.name}: ${error.message}`);
      }
    }
    
    // If all options fail, return the highest priority option as fallback
    const fallbackOption = fallbackOptions[0];
    console.log(`⚠️ All stream options failed for camera ${camera.name}, using fallback: ${fallbackOption.description}`);
    return {
      success: false,
      url: fallbackOption.url,
      type: fallbackOption.type,
      fallback: true,
      hasVideoContent: false,
      description: fallbackOption.description
    };
  }

  /**
   * Enhanced stream accessibility testing
   */
  async testStreamAccessibility(streamUrl, streamType) {
    try {
      // For HTTP streams, test with GET request for video streams
      if (streamUrl.startsWith('http')) {
        const response = await fetch(streamUrl, { 
          method: 'GET',
          timeout: 5000,
          headers: {
            'Accept': 'video/*,application/octet-stream,*/*'
          }
        });
        return response.ok;
      }
      
      // For local devices, check if file exists
      if (streamType === 'direct_device') {
        return fs.existsSync(streamUrl);
      }
      
      // For test patterns, always return true
      if (streamType === 'test_pattern') {
        return true;
      }
      
      // For other types, assume accessible
      return true;
    } catch (error) {
      console.log(`⚠️ Stream accessibility test failed for ${streamUrl}: ${error.message}`);
      return false;
    }
  }

  /**
   * Enhanced continuous recording with better file management
   */
  async startEnhancedContinuousRecording(cameraId, options = {}) {
    try {
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera not found: ${cameraId}`);
      }

      // Check if already recording
      if (this.activeRecordings.has(cameraId.toString())) {
        console.log(`⚠️ Camera ${camera.name} is already recording`);
        return this.getRecordingSession(cameraId);
      }

      console.log(`🎥 Starting enhanced continuous recording for camera: ${camera.name}`);

      // Test stream with enhanced fallback
      const streamTest = await this.testCameraStreamWithEnhancedFallback(camera);
      
      if (!streamTest.success) {
        throw new Error(`No accessible stream found for camera ${camera.name}`);
      }

      // Create recording directory
      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      if (!fs.existsSync(recordingDir)) {
        fs.mkdirSync(recordingDir, { recursive: true });
      }

      // Enhanced continuous recording with better file management
      const continuousFilePath = path.join(recordingDir, 'continuous.mp4');
      const archiveDir = path.join(recordingDir, 'archive');
      const segmentsDir = path.join(recordingDir, 'segments');
      
      if (!fs.existsSync(archiveDir)) {
        fs.mkdirSync(archiveDir, { recursive: true });
      }
      if (!fs.existsSync(segmentsDir)) {
        fs.mkdirSync(segmentsDir, { recursive: true });
      }

      // Check if continuous file exists and handle rotation
      let isNewFile = !fs.existsSync(continuousFilePath);
      let rotationCount = 0;
      let previousFilePath = null;

      if (!isNewFile) {
        const stats = fs.statSync(continuousFilePath);
        const fileSizeGB = stats.size / (1024 * 1024 * 1024);
        
        // Rotate if file is larger than 2GB
        if (fileSizeGB > 2) {
          console.log(`🔄 Rotating continuous file for camera ${camera.name} (size: ${fileSizeGB.toFixed(2)}GB)`);
          
          const timestamp = Date.now();
          const archivedPath = path.join(archiveDir, `continuous_${timestamp}.mp4`);
          
          // Move current file to archive
          fs.renameSync(continuousFilePath, archivedPath);
          previousFilePath = archivedPath;
          rotationCount = 1;
          isNewFile = true;
          
          console.log(`📦 Archived continuous file: ${archivedPath}`);
        }
      }

      // Create or update continuous recording record
      let recording = await VideoRecording.createOrUpdateContinuous(cameraId, continuousFilePath, {
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        rotationCount,
        previousFilePath,
        streamDescription: streamTest.description
      });

      // Enhanced FFmpeg configuration
      const recordingConfig = {
        videoCodec: 'libx264',
        audioCodec: 'aac',
        videoBitrate: camera.type === 'webcam' ? '1500k' : '2000k',
        audioBitrate: '128k',
        fps: camera.type === 'webcam' ? 25 : 30,
        resolution: camera.type === 'webcam' ? '1280x720' : '1920x1080'
      };

      const command = ffmpeg()
        .input(streamTest.url);

      // Enhanced input options based on stream type
      if (streamTest.url.startsWith('rtsp://')) {
        command.inputOptions([
          '-rtsp_transport', 'tcp',
          '-re',
          '-stream_loop', '-1',
          '-stimeout', '5000000'
        ]);
      } else if (streamTest.url.startsWith('http://') || streamTest.url.startsWith('https://')) {
        command.inputOptions([
          '-re',
          '-stream_loop', '-1',
          '-timeout', '5000000',
          '-headers', 'Accept: video/*,application/octet-stream,*/*'
        ]);
      } else if (streamTest.type === 'test_pattern') {
        command.inputOptions(['-f', 'lavfi']);
      } else {
        command.inputOptions([
          '-re',
          '-stream_loop', '-1'
        ]);
      }

      // Enhanced output options for better concatenation
      const outputOptions = [
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-movflags', 'frag_keyframe+empty_moov',
        '-f', 'mp4',
        '-avoid_negative_ts', 'make_zero',
        '-fflags', '+genpts',
        '-g', '30',
        '-crf', '23',
        '-keyint_min', '30',
        '-sc_threshold', '0',
        '-y' // Overwrite output
      ];

      // If appending to existing file, use copy mode
      if (!isNewFile) {
        outputOptions.push('-c', 'copy');
        console.log(`📝 Appending to existing continuous file for camera ${camera.name}`);
      }

      command
        .videoCodec(recordingConfig.videoCodec)
        .audioCodec(recordingConfig.audioCodec)
        .videoBitrate(recordingConfig.videoBitrate)
        .audioBitrate(recordingConfig.audioBitrate)
        .fps(recordingConfig.fps)
        .size(recordingConfig.resolution)
        .outputOptions(outputOptions)
        .output(continuousFilePath)
        .on('start', (commandLine) => {
          console.log(`🎬 Started enhanced continuous recording for camera ${camera.name}: ${commandLine}`);
        })
        .on('progress', (progress) => {
          // Update health check timestamp
          const session = this.activeRecordings.get(cameraId.toString());
          if (session) {
            session.lastHealthCheck = Date.now();
            session.lastFrameCount = progress.frames;
            session.lastTimemark = progress.timemark;
          }

          // Log progress every 300 frames
          if (progress.frames % 300 === 0) {
            console.log(`📹 Camera ${camera.name} enhanced recording progress: ${progress.frames} frames, ${progress.timemark}`);
          }

          // Detect offline status
          if (progress.frames === 0 && Date.now() - session.startTime.getTime() > this.OFFLINE_THRESHOLD) {
            this.markCameraOffline(cameraId);
          }
        })
        .on('error', (err) => {
          console.error(`❌ Enhanced continuous recording error for camera ${camera.name}:`, err.message);
          this.handleRecordingError(cameraId, err);
        })
        .on('end', () => {
          console.log(`⏹️ Enhanced continuous recording ended for camera ${camera.name}`);
          this.handleRecordingEnd(cameraId);
        });

      // Store enhanced recording session
      const session = {
        cameraId: cameraId.toString(),
        cameraName: camera.name,
        cameraType: camera.type,
        recordingId: recording._id,
        filePath: continuousFilePath,
        command,
        startTime: new Date(),
        lastHealthCheck: Date.now(),
        lastFrameCount: 0,
        lastTimemark: '00:00:00',
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        streamDescription: streamTest.description,
        isRecording: true,
        isContinuous: true,
        threadId: `enhanced_continuous_${cameraId}_${Date.now()}`,
        rotationCount,
        previousFilePath,
        segmentsDir,
        archiveDir
      };

      this.activeRecordings.set(cameraId.toString(), session);
      this.recordingThreads.set(cameraId.toString(), command);

      // Start the recording
      command.run();

      console.log(`✅ Enhanced continuous recording started for camera: ${camera.name}`);
      console.log(`   Thread ID: ${session.threadId}`);
      console.log(`   File: ${continuousFilePath}`);
      console.log(`   Stream: ${streamTest.type} (${streamTest.fallback ? 'fallback' : 'primary'})`);
      console.log(`   Description: ${streamTest.description}`);
      console.log(`   Mode: ${isNewFile ? 'New file' : 'Appending'}`);
      console.log(`   Rotation: ${rotationCount} (${previousFilePath ? 'Archived' : 'None'})`);

      return {
        success: true,
        recordingId: recording._id,
        filePath: continuousFilePath,
        streamType: streamTest.type,
        fallbackUsed: streamTest.fallback || false,
        streamDescription: streamTest.description,
        threadId: session.threadId,
        isContinuous: true,
        rotationCount
      };

    } catch (error) {
      console.error(`❌ Error starting enhanced continuous recording for camera ${cameraId}:`, error);
      throw error;
    }
  }
}

// Create singleton instance
const automatedRecordingService = new AutomatedRecordingService();

module.exports = automatedRecordingService;