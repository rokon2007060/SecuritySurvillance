#!/usr/bin/env node

/**
 * Auto-Trimming Test Script
 * 
 * This script tests the automatic video trimming functionality
 * to ensure recordings don't exceed 2GB per camera.
 */

const fs = require('fs');
const path = require('path');

// Mock the automated recording service for testing
class MockAutomatedRecordingService {
  constructor() {
    this.MAX_RECORDING_SIZE_GB = 2;
    this.MAX_RECORDING_SIZE_BYTES = this.MAX_RECORDING_SIZE_GB * 1024 * 1024 * 1024;
    this.TRIM_CHECK_INTERVAL = 60000; // 1 minute
    this.trimIntervals = new Map();
  }

  /**
   * Start automatic video trimming for a camera
   */
  startAutoTrimming(cameraId) {
    console.log(`🔄 Started auto-trimming for camera ${cameraId}`);
    console.log(`   Max size: ${this.MAX_RECORDING_SIZE_GB}GB`);
    console.log(`   Check interval: ${this.TRIM_CHECK_INTERVAL}ms`);
    
    const interval = setInterval(() => {
      this.checkAndTrimRecording(cameraId);
    }, this.TRIM_CHECK_INTERVAL);
    
    this.trimIntervals.set(cameraId.toString(), interval);
  }

  /**
   * Stop automatic video trimming for a camera
   */
  stopAutoTrimming(cameraId) {
    const interval = this.trimIntervals.get(cameraId.toString());
    if (interval) {
      clearInterval(interval);
      this.trimIntervals.delete(cameraId.toString());
      console.log(`⏹️ Stopped auto-trimming for camera ${cameraId}`);
    }
  }

  /**
   * Check and trim recording if it exceeds size limit
   */
  async checkAndTrimRecording(cameraId) {
    try {
      // Simulate checking file size
      const filePath = `/home/rokon/system project/SecuritySurvillance/backend/uploads/recordings/${cameraId}/continuous.mp4`;
      
      if (!fs.existsSync(filePath)) {
        console.log(`⚠️ No recording file found for camera ${cameraId}`);
        return;
      }

      const stats = fs.statSync(filePath);
      const fileSize = stats.size;
      const fileSizeGB = fileSize / (1024 * 1024 * 1024);

      console.log(`📏 Camera ${cameraId} recording size: ${fileSizeGB.toFixed(2)}GB`);

      if (fileSize > this.MAX_RECORDING_SIZE_BYTES) {
        console.log(`📏 Recording for camera ${cameraId} exceeds ${this.MAX_RECORDING_SIZE_GB}GB (${fileSizeGB.toFixed(2)}GB), trimming...`);
        await this.trimRecording(cameraId, filePath);
      } else {
        console.log(`✅ Camera ${cameraId} recording size is within limits`);
      }
    } catch (error) {
      console.error(`❌ Error checking recording size for camera ${cameraId}:`, error);
    }
  }

  /**
   * Trim recording to keep only recent content
   */
  async trimRecording(cameraId, filePath) {
    try {
      console.log(`✂️ Trimming recording for camera ${cameraId}`);
      console.log(`   File: ${filePath}`);
      
      // Get video duration using ffprobe
      const duration = await this.getVideoDuration(filePath);
      if (!duration) {
        throw new Error('Could not determine video duration');
      }

      console.log(`   Duration: ${duration}s`);

      // Calculate how much to trim (keep last 30 minutes)
      const keepDuration = 30 * 60; // 30 minutes in seconds
      const trimDuration = Math.max(0, duration - keepDuration);

      if (trimDuration <= 0) {
        console.log(`⚠️ Video too short to trim (${duration}s), keeping as is`);
        return;
      }

      console.log(`   Trimming: removing first ${trimDuration}s (keeping last ${keepDuration}s)`);

      // Create temporary file for trimmed video
      const tempPath = filePath + '.tmp';
      
      // Use FFmpeg to trim the video (keep the end portion)
      const ffmpeg = require('fluent-ffmpeg');
      const command = ffmpeg()
        .input(filePath)
        .inputOptions([
          '-ss', trimDuration.toString(), // Start from trim point
          '-avoid_negative_ts', 'make_zero'
        ])
        .outputOptions([
          '-c', 'copy', // Copy streams without re-encoding
          '-avoid_negative_ts', 'make_zero'
        ])
        .output(tempPath);

      return new Promise((resolve, reject) => {
        command.on('end', async () => {
          try {
            // Replace original file with trimmed version
            fs.unlinkSync(filePath);
            fs.renameSync(tempPath, filePath);
            
            // Get new file size
            const newStats = fs.statSync(filePath);
            const newSizeGB = newStats.size / (1024 * 1024 * 1024);
            
            console.log(`✅ Successfully trimmed recording for camera ${cameraId}: ${newSizeGB.toFixed(2)}GB`);
            
            resolve();
          } catch (error) {
            console.error(`❌ Error replacing trimmed file for camera ${cameraId}:`, error);
            reject(error);
          }
        });

        command.on('error', (error) => {
          console.error(`❌ Error trimming recording for camera ${cameraId}:`, error);
          // Clean up temp file if it exists
          if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
          }
          reject(error);
        });

        command.run();
      });

    } catch (error) {
      console.error(`❌ Error trimming recording for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Get video duration using ffprobe
   */
  async getVideoDuration(filePath) {
    return new Promise((resolve, reject) => {
      const ffmpeg = require('fluent-ffmpeg');
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(err);
          return;
        }
        
        const duration = metadata.format?.duration;
        resolve(duration ? parseFloat(duration) : null);
      });
    });
  }
}

// Test function
async function testAutoTrimming() {
  console.log('🧪 Testing Auto-Trimming Functionality');
  console.log('=====================================');

  const service = new MockAutomatedRecordingService();
  
  // Test camera IDs
  const testCameras = [
    '6894b074c444e1e0c13cc51d',
    '6894b074c444e1e0c13cc51b',
    '6894b074c444e1e0c13cc519'
  ];

  console.log('\n📋 Configuration:');
  console.log(`   Max recording size: ${service.MAX_RECORDING_SIZE_GB}GB`);
  console.log(`   Check interval: ${service.TRIM_CHECK_INTERVAL}ms`);
  console.log(`   Keep duration: 30 minutes`);

  console.log('\n🔍 Checking existing recordings:');
  
  for (const cameraId of testCameras) {
    const filePath = `/home/rokon/system project/SecuritySurvillance/backend/uploads/recordings/${cameraId}/continuous.mp4`;
    
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      const fileSizeGB = stats.size / (1024 * 1024 * 1024);
      console.log(`   Camera ${cameraId}: ${fileSizeGB.toFixed(2)}GB`);
      
      if (fileSizeGB > service.MAX_RECORDING_SIZE_GB) {
        console.log(`   ⚠️  Exceeds limit!`);
      } else {
        console.log(`   ✅ Within limits`);
      }
    } else {
      console.log(`   Camera ${cameraId}: No recording file`);
    }
  }

  console.log('\n🔄 Starting auto-trimming for test cameras...');
  
  // Start auto-trimming for each camera
  for (const cameraId of testCameras) {
    service.startAutoTrimming(cameraId);
  }

  console.log('\n⏰ Auto-trimming started. Check logs for trimming activity.');
  console.log('   Press Ctrl+C to stop...');

  // Keep the script running to observe trimming
  process.on('SIGINT', () => {
    console.log('\n⏹️  Stopping auto-trimming...');
    for (const cameraId of testCameras) {
      service.stopAutoTrimming(cameraId);
    }
    console.log('✅ Test completed');
    process.exit(0);
  });
}

// Run the test
if (require.main === module) {
  testAutoTrimming().catch(console.error);
}

module.exports = { MockAutomatedRecordingService }; 