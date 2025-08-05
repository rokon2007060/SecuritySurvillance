const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

/**
 * Backend Webcam Manager Service
 * 
 * Provides webcam stream management for recording purposes
 * Uses similar methodology to frontend webcamManager.js
 */
class WebcamManagerService {
  constructor() {
    this.activeStreams = new Map(); // cameraId -> stream info
    this.streamProcesses = new Map(); // cameraId -> ffmpeg process
    this.fallbackAttempts = new Map(); // cameraId -> attempt count
    this.deviceCache = new Map();
    this.cacheTimeout = 30000; // 30 seconds
  }

  /**
   * Get webcam stream URL for recording
   */
  async getWebcamStreamUrl(cameraId, options = {}) {
    try {
      console.log(`🎥 Getting webcam stream URL for camera ${cameraId}`);
      
      // Check if we already have an active stream
      if (this.activeStreams.has(cameraId)) {
        const streamInfo = this.activeStreams.get(cameraId);
        if (streamInfo.isActive && streamInfo.url) {
          console.log(`✅ Using existing webcam stream for camera ${cameraId}: ${streamInfo.url}`);
          return streamInfo;
        }
      }

      // Get available webcam options
      const webcamOptions = await this.getWebcamOptions(cameraId);
      
      // Try each option in priority order
      for (const option of webcamOptions) {
        try {
          console.log(`🔍 Testing webcam option: ${option.type} - ${option.description}`);
          
          const isAccessible = await this.testWebcamAccessibility(option.url, option.type);
          
          if (isAccessible) {
            console.log(`✅ Webcam option accessible: ${option.type}`);
            
            // Create stream info
            const streamInfo = {
              cameraId,
              url: option.url,
              type: option.type,
              description: option.description,
              isActive: true,
              fallbackUsed: option.priority > 1,
              timestamp: Date.now()
            };
            
            // Store active stream
            this.activeStreams.set(cameraId, streamInfo);
            
            console.log(`✅ Webcam stream established for camera ${cameraId}: ${option.type}`);
            return streamInfo;
          }
        } catch (error) {
          console.log(`❌ Webcam option failed: ${option.type} - ${error.message}`);
          continue;
        }
      }
      
      throw new Error('No accessible webcam options found');
      
    } catch (error) {
      console.error(`❌ Error getting webcam stream for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Get available webcam options in priority order
   */
  async getWebcamOptions(cameraId) {
    const options = [];
    
    // Priority 1: Direct device access
    const devices = ['/dev/video0', '/dev/video1', '/dev/video2'];
    for (const device of devices) {
      if (fs.existsSync(device)) {
        options.push({
          type: 'direct_device',
          url: device,
          priority: 1,
          description: `Direct device access: ${device}`
        });
        break; // Use first available device
      }
    }
    
    // Priority 2: Public webcam endpoint
    options.push({
      type: 'public_webcam',
      url: `http://localhost:5000/api/camera-management/${cameraId}/webcam/public`,
      priority: 2,
      description: 'Public webcam endpoint'
    });
    
    // Priority 3: Authenticated webcam endpoint
    options.push({
      type: 'auth_webcam',
      url: `http://localhost:5000/api/camera-management/${cameraId}/webcam`,
      priority: 3,
      description: 'Authenticated webcam endpoint'
    });
    
    // Priority 4: WebSocket stream (converted to HTTP)
    options.push({
      type: 'websocket_stream',
      url: `http://localhost:5000/api/camera-management/${cameraId}/stream`,
      priority: 4,
      description: 'WebSocket stream endpoint'
    });
    
    // Priority 5: Test pattern (last resort)
    options.push({
      type: 'test_pattern',
      url: 'testsrc=size=1280x720:rate=30',
      priority: 5,
      description: 'Test pattern fallback'
    });
    
    return options;
  }

  /**
   * Test webcam accessibility
   */
  async testWebcamAccessibility(url, type) {
    try {
      if (type === 'direct_device') {
        // Check if device file exists and is readable
        return fs.existsSync(url) && fs.accessSync(url, fs.constants.R_OK);
      }
      
      if (type === 'test_pattern') {
        // Test pattern is always accessible
        return true;
      }
      
      if (url.startsWith('http')) {
        // Test HTTP endpoint
        const response = await axios.head(url, { 
          timeout: 5000,
          validateStatus: () => true // Don't throw on any status
        });
        return response.status === 200;
      }
      
      return false;
    } catch (error) {
      console.log(`⚠️ Webcam accessibility test failed for ${type}: ${error.message}`);
      return false;
    }
  }

  /**
   * Start recording from webcam stream
   */
  async startWebcamRecording(cameraId, outputPath, options = {}) {
    try {
      console.log(`🎬 Starting webcam recording for camera ${cameraId}`);
      
      // Get webcam stream URL
      const streamInfo = await this.getWebcamStreamUrl(cameraId, options);
      
      // Stop existing recording if any
      await this.stopWebcamRecording(cameraId);
      
      // Create recording directory
      const outputDir = path.dirname(outputPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      
      // Configure FFmpeg command
      const command = ffmpeg();
      
      // Set input based on stream type
      if (streamInfo.type === 'test_pattern') {
        command.input(streamInfo.url).inputOptions(['-f', 'lavfi']);
      } else if (streamInfo.type === 'direct_device') {
        command.input(streamInfo.url);
      } else {
        command.input(streamInfo.url);
      }
      
      // Configure output options
      const outputOptions = [
        '-c:v', 'libx264',
        '-c:a', 'aac',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-crf', '23',
        '-f', 'mp4',
        '-movflags', 'frag_keyframe+empty_moov'
      ];
      
      // Add stream-specific options
      if (streamInfo.type === 'direct_device') {
        outputOptions.push(
          '-input_format', 'v4l2',
          '-video_size', '1280x720',
          '-framerate', '30'
        );
      }
      
      command
        .outputOptions(outputOptions)
        .output(outputPath)
        .on('start', (commandLine) => {
          console.log(`🎬 Started webcam recording for camera ${cameraId}: ${commandLine}`);
        })
        .on('progress', (progress) => {
          // Update stream info with progress
          const currentInfo = this.activeStreams.get(cameraId);
          if (currentInfo) {
            currentInfo.lastProgress = progress;
            currentInfo.lastUpdate = Date.now();
          }
          
          // Log progress every 300 frames
          if (progress.frames % 300 === 0) {
            console.log(`📹 Webcam recording progress for camera ${cameraId}: ${progress.frames} frames, ${progress.timemark}`);
          }
        })
        .on('error', (err) => {
          console.error(`❌ Webcam recording error for camera ${cameraId}:`, err.message);
          this.handleWebcamRecordingError(cameraId, err);
        })
        .on('end', () => {
          console.log(`⏹️ Webcam recording ended for camera ${cameraId}`);
          this.handleWebcamRecordingEnd(cameraId);
        });
      
      // Store process reference
      this.streamProcesses.set(cameraId, command);
      
      // Update stream info
      const updatedInfo = {
        ...streamInfo,
        outputPath,
        process: command,
        startTime: Date.now()
      };
      this.activeStreams.set(cameraId, updatedInfo);
      
      // Start recording
      command.run();
      
      return {
        success: true,
        streamInfo: updatedInfo,
        outputPath
      };
      
    } catch (error) {
      console.error(`❌ Error starting webcam recording for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Stop webcam recording
   */
  async stopWebcamRecording(cameraId) {
    try {
      const process = this.streamProcesses.get(cameraId);
      if (process) {
        console.log(`⏹️ Stopping webcam recording for camera ${cameraId}`);
        process.kill('SIGTERM');
        this.streamProcesses.delete(cameraId);
      }
      
      const streamInfo = this.activeStreams.get(cameraId);
      if (streamInfo) {
        streamInfo.isActive = false;
        streamInfo.endTime = Date.now();
        this.activeStreams.set(cameraId, streamInfo);
      }
      
      console.log(`✅ Webcam recording stopped for camera ${cameraId}`);
    } catch (error) {
      console.error(`❌ Error stopping webcam recording for camera ${cameraId}:`, error);
    }
  }

  /**
   * Handle webcam recording error
   */
  async handleWebcamRecordingError(cameraId, error) {
    console.error(`❌ Webcam recording error for camera ${cameraId}:`, error.message);
    
    // Try fallback if not already tried
    const attempts = this.fallbackAttempts.get(cameraId) || 0;
    if (attempts < 3) {
      console.log(`🔄 Attempting webcam recording fallback for camera ${cameraId} (attempt ${attempts + 1})`);
      this.fallbackAttempts.set(cameraId, attempts + 1);
      
      // Remove current stream and try again
      this.activeStreams.delete(cameraId);
      this.streamProcesses.delete(cameraId);
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Retry with different options
      try {
        const streamInfo = this.activeStreams.get(cameraId);
        if (streamInfo) {
          await this.startWebcamRecording(cameraId, streamInfo.outputPath);
        }
      } catch (retryError) {
        console.error(`❌ Webcam recording fallback failed for camera ${cameraId}:`, retryError.message);
      }
    }
  }

  /**
   * Handle webcam recording end
   */
  async handleWebcamRecordingEnd(cameraId) {
    console.log(`⏹️ Webcam recording ended for camera ${cameraId}`);
    
    // Clean up
    this.streamProcesses.delete(cameraId);
    
    const streamInfo = this.activeStreams.get(cameraId);
    if (streamInfo) {
      streamInfo.isActive = false;
      streamInfo.endTime = Date.now();
      this.activeStreams.set(cameraId, streamInfo);
    }
  }

  /**
   * Get active webcam streams
   */
  getActiveStreams() {
    const active = [];
    for (const [cameraId, streamInfo] of this.activeStreams) {
      if (streamInfo.isActive) {
        active.push({
          cameraId,
          type: streamInfo.type,
          description: streamInfo.description,
          fallbackUsed: streamInfo.fallbackUsed,
          startTime: streamInfo.startTime,
          lastUpdate: streamInfo.lastUpdate
        });
      }
    }
    return active;
  }

  /**
   * Get stream info for a camera
   */
  getStreamInfo(cameraId) {
    return this.activeStreams.get(cameraId);
  }

  /**
   * Check if camera has active webcam stream
   */
  isActiveStream(cameraId) {
    const streamInfo = this.activeStreams.get(cameraId);
    return streamInfo && streamInfo.isActive;
  }

  /**
   * Reset all streams and processes
   */
  reset() {
    console.log('🔄 Resetting webcam manager service');
    
    // Stop all active recordings
    for (const [cameraId, process] of this.streamProcesses) {
      try {
        process.kill('SIGTERM');
      } catch (error) {
        console.warn(`⚠️ Error stopping process for camera ${cameraId}:`, error);
      }
    }
    
    // Clear all data
    this.activeStreams.clear();
    this.streamProcesses.clear();
    this.fallbackAttempts.clear();
    this.deviceCache.clear();
    
    console.log('✅ Webcam manager service reset complete');
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      activeStreams: this.activeStreams.size,
      activeProcesses: this.streamProcesses.size,
      fallbackAttempts: this.fallbackAttempts.size,
      cachedDevices: this.deviceCache.size
    };
  }
}

// Create singleton instance
const webcamManagerService = new WebcamManagerService();

module.exports = webcamManagerService; 