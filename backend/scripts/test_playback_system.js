/**
 * Playback System Integration Test Script
 * 
 * This script tests the complete playback system automation with:
 * - Webcam fallback mechanisms
 * - Continuous file concatenation
 * - File integrity checks
 * - Health monitoring
 * - Playback API endpoints
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const config = require('../config/config');

// Import services
const automatedRecordingService = require('../services/automatedRecordingService');
const Camera = require('../models/Camera');
const VideoRecording = require('../models/VideoRecording');

class PlaybackSystemTester {
  constructor() {
    this.baseUrl = 'http://localhost:5000';
    this.testResults = [];
    this.authToken = null;
  }

  /**
   * Initialize the test environment
   */
  async initialize() {
    console.log('🧪 Initializing Playback System Test...');
    
    try {
      // Connect to database
      await mongoose.connect(config.database.uri, config.database.options);
      console.log('✅ Database connected');
      
      // Initialize recording service
      await automatedRecordingService.initialize();
      console.log('✅ Recording service initialized');
      
      // Get auth token (you'll need to implement login)
      this.authToken = await this.getAuthToken();
      
      console.log('✅ Test environment initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize test environment:', error);
      return false;
    }
  }

  /**
   * Get authentication token
   */
  async getAuthToken() {
    // This is a placeholder - implement actual login
    return 'test-token';
  }

  /**
   * Test webcam fallback mechanisms
   */
  async testWebcamFallbacks() {
    console.log('\n🔍 Testing Webcam Fallback Mechanisms...');
    
    try {
      // Get all webcam cameras
      const webcamCameras = await Camera.find({ type: 'webcam', status: 'active' });
      console.log(`📹 Found ${webcamCameras.length} webcam cameras`);
      
      for (const camera of webcamCameras) {
        console.log(`\n🔍 Testing fallbacks for camera: ${camera.name}`);
        
        // Test enhanced fallback options
        const fallbackOptions = await automatedRecordingService.getEnhancedWebcamFallbacks(camera);
        console.log(`   Available fallback options: ${fallbackOptions.length}`);
        
        for (const option of fallbackOptions) {
          console.log(`   - ${option.type}: ${option.description}`);
        }
        
        // Test stream accessibility
        const streamTest = await automatedRecordingService.testCameraStreamWithEnhancedFallback(camera);
        
        if (streamTest.success) {
          console.log(`   ✅ Stream accessible via: ${streamTest.type}`);
          console.log(`   📝 Description: ${streamTest.description}`);
          console.log(`   🔄 Fallback used: ${streamTest.fallback ? 'Yes' : 'No'}`);
        } else {
          console.log(`   ❌ No accessible stream found`);
        }
        
        this.testResults.push({
          test: 'webcam_fallbacks',
          camera: camera.name,
          success: streamTest.success,
          streamType: streamTest.type,
          fallbackUsed: streamTest.fallback
        });
      }
      
      return true;
    } catch (error) {
      console.error('❌ Webcam fallback test failed:', error);
      return false;
    }
  }

  /**
   * Test continuous recording with file concatenation
   */
  async testContinuousRecording() {
    console.log('\n🎥 Testing Continuous Recording with File Concatenation...');
    
    try {
      // Get active cameras
      const activeCameras = await Camera.find({ status: 'active' });
      console.log(`📹 Found ${activeCameras.length} active cameras`);
      
      for (const camera of activeCameras) {
        console.log(`\n🎥 Testing continuous recording for camera: ${camera.name}`);
        
        // Start enhanced continuous recording
        const result = await automatedRecordingService.startEnhancedContinuousRecording(camera._id);
        
        if (result.success) {
          console.log(`   ✅ Continuous recording started`);
          console.log(`   📁 File: ${result.filePath}`);
          console.log(`   🔄 Stream: ${result.streamType}`);
          console.log(`   📝 Description: ${result.streamDescription}`);
          console.log(`   🔄 Fallback used: ${result.fallbackUsed ? 'Yes' : 'No'}`);
          
          // Wait a bit for recording to start
          await new Promise(resolve => setTimeout(resolve, 5000));
          
          // Test file concatenation
          await this.testFileConcatenation(camera._id, result.filePath);
          
          // Stop recording
          await automatedRecordingService.stopRecording(camera._id);
          
          this.testResults.push({
            test: 'continuous_recording',
            camera: camera.name,
            success: true,
            filePath: result.filePath,
            streamType: result.streamType
          });
        } else {
          console.log(`   ❌ Failed to start continuous recording`);
          this.testResults.push({
            test: 'continuous_recording',
            camera: camera.name,
            success: false,
            error: 'Failed to start recording'
          });
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ Continuous recording test failed:', error);
      return false;
    }
  }

  /**
   * Test file concatenation
   */
  async testFileConcatenation(cameraId, continuousFilePath) {
    console.log(`   🔄 Testing file concatenation for camera ${cameraId}`);
    
    try {
      // Create a test segment file
      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      const segmentsDir = path.join(recordingDir, 'segments');
      const testSegmentPath = path.join(segmentsDir, 'test_segment.mp4');
      
      // Ensure directories exist
      if (!fs.existsSync(segmentsDir)) {
        fs.mkdirSync(segmentsDir, { recursive: true });
      }
      
      // Create a dummy test segment (in real scenario, this would be a real recording)
      const testContent = 'test video content';
      fs.writeFileSync(testSegmentPath, testContent);
      
      // Test concatenation
      const concatenationResult = await automatedRecordingService.concatenateContinuousFiles(
        cameraId,
        testSegmentPath,
        continuousFilePath
      );
      
      if (concatenationResult) {
        console.log(`   ✅ File concatenation successful`);
      } else {
        console.log(`   ❌ File concatenation failed`);
      }
      
      // Clean up test file
      if (fs.existsSync(testSegmentPath)) {
        fs.unlinkSync(testSegmentPath);
      }
      
    } catch (error) {
      console.error(`   ❌ File concatenation test failed:`, error);
    }
  }

  /**
   * Test playback API endpoints
   */
  async testPlaybackAPIs() {
    console.log('\n🎬 Testing Playback API Endpoints...');
    
    try {
      const activeCameras = await Camera.find({ status: 'active' });
      
      for (const camera of activeCameras) {
        console.log(`\n🎬 Testing playback APIs for camera: ${camera.name}`);
        
        // Test continuous info endpoint
        try {
          const infoResponse = await axios.get(
            `${this.baseUrl}/api/recordings/camera/${camera._id}/continuous/info`,
            {
              headers: { 'x-auth-token': this.authToken }
            }
          );
          
          if (infoResponse.data.success) {
            console.log(`   ✅ Continuous info API working`);
            console.log(`   📊 Integrity: ${infoResponse.data.data.recording.integrityStatus}`);
            console.log(`   📁 File exists: ${infoResponse.data.data.recording.fileStats.exists}`);
          } else {
            console.log(`   ❌ Continuous info API failed`);
          }
        } catch (error) {
          console.log(`   ❌ Continuous info API error: ${error.message}`);
        }
        
        // Test health endpoint
        try {
          const healthResponse = await axios.get(
            `${this.baseUrl}/api/recordings/camera/${camera._id}/continuous/health`,
            {
              headers: { 'x-auth-token': this.authToken }
            }
          );
          
          if (healthResponse.data.success) {
            console.log(`   ✅ Health API working`);
            console.log(`   🏥 Health score: ${healthResponse.data.data.health.score}%`);
            console.log(`   📊 Status: ${healthResponse.data.data.health.status}`);
          } else {
            console.log(`   ❌ Health API failed`);
          }
        } catch (error) {
          console.log(`   ❌ Health API error: ${error.message}`);
        }
        
        // Test restart endpoint
        try {
          const restartResponse = await axios.post(
            `${this.baseUrl}/api/recordings/camera/${camera._id}/continuous/restart`,
            {},
            {
              headers: { 'x-auth-token': this.authToken }
            }
          );
          
          if (restartResponse.data.success) {
            console.log(`   ✅ Restart API working`);
          } else {
            console.log(`   ❌ Restart API failed`);
          }
        } catch (error) {
          console.log(`   ❌ Restart API error: ${error.message}`);
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ Playback API test failed:', error);
      return false;
    }
  }

  /**
   * Test file integrity checks
   */
  async testFileIntegrity() {
    console.log('\n🔍 Testing File Integrity Checks...');
    
    try {
      const activeCameras = await Camera.find({ status: 'active' });
      
      for (const camera of activeCameras) {
        console.log(`\n🔍 Testing file integrity for camera: ${camera.name}`);
        
        // Get continuous recording
        const recording = await VideoRecording.getContinuousRecording(camera._id);
        
        if (recording && recording.filePath) {
          const fileExists = fs.existsSync(recording.filePath);
          const fileSize = fileExists ? fs.statSync(recording.filePath).size : 0;
          const isCorrupted = fileSize < 1024;
          
          console.log(`   📁 File exists: ${fileExists}`);
          console.log(`   📊 File size: ${fileSize} bytes`);
          console.log(`   ❌ Is corrupted: ${isCorrupted}`);
          
          // Test file validation
          if (fileExists) {
            const isValid = await automatedRecordingService.validateRecordedFile(recording.filePath, camera._id);
            console.log(`   ✅ File validation: ${isValid ? 'Passed' : 'Failed'}`);
          }
          
          this.testResults.push({
            test: 'file_integrity',
            camera: camera.name,
            fileExists,
            fileSize,
            isCorrupted,
            isValid: fileExists && !isCorrupted
          });
        } else {
          console.log(`   ❌ No continuous recording found`);
          this.testResults.push({
            test: 'file_integrity',
            camera: camera.name,
            fileExists: false,
            fileSize: 0,
            isCorrupted: false,
            isValid: false
          });
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ File integrity test failed:', error);
      return false;
    }
  }

  /**
   * Test offline detection
   */
  async testOfflineDetection() {
    console.log('\n📡 Testing Offline Detection...');
    
    try {
      const activeCameras = await Camera.find({ status: 'active' });
      
      for (const camera of activeCameras) {
        console.log(`\n📡 Testing offline detection for camera: ${camera.name}`);
        
        const isOffline = automatedRecordingService.isCameraOffline(camera._id);
        const offlinePeriods = automatedRecordingService.getOfflinePeriods(camera._id);
        
        console.log(`   📡 Currently offline: ${isOffline}`);
        console.log(`   📊 Offline periods: ${offlinePeriods.length}`);
        
        this.testResults.push({
          test: 'offline_detection',
          camera: camera.name,
          isOffline,
          offlinePeriodCount: offlinePeriods.length
        });
      }
      
      return true;
    } catch (error) {
      console.error('❌ Offline detection test failed:', error);
      return false;
    }
  }

  /**
   * Generate test report
   */
  generateReport() {
    console.log('\n📊 Test Report');
    console.log('==============');
    
    const totalTests = this.testResults.length;
    const successfulTests = this.testResults.filter(result => result.success !== false).length;
    const failedTests = totalTests - successfulTests;
    
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Successful: ${successfulTests}`);
    console.log(`Failed: ${failedTests}`);
    console.log(`Success Rate: ${((successfulTests / totalTests) * 100).toFixed(2)}%`);
    
    // Group results by test type
    const testGroups = {};
    this.testResults.forEach(result => {
      if (!testGroups[result.test]) {
        testGroups[result.test] = [];
      }
      testGroups[result.test].push(result);
    });
    
    console.log('\n📋 Detailed Results:');
    Object.keys(testGroups).forEach(testType => {
      const group = testGroups[testType];
      const groupSuccess = group.filter(r => r.success !== false).length;
      console.log(`\n${testType}:`);
      console.log(`  Success Rate: ${groupSuccess}/${group.length} (${((groupSuccess / group.length) * 100).toFixed(2)}%)`);
      
      group.forEach(result => {
        const status = result.success !== false ? '✅' : '❌';
        console.log(`  ${status} ${result.camera}: ${result.success !== false ? 'PASS' : 'FAIL'}`);
      });
    });
    
    return {
      totalTests,
      successfulTests,
      failedTests,
      successRate: (successfulTests / totalTests) * 100,
      details: this.testResults
    };
  }

  /**
   * Run all tests
   */
  async runAllTests() {
    console.log('🚀 Starting Playback System Integration Tests...');
    
    const tests = [
      { name: 'Webcam Fallbacks', fn: () => this.testWebcamFallbacks() },
      { name: 'Continuous Recording', fn: () => this.testContinuousRecording() },
      { name: 'Playback APIs', fn: () => this.testPlaybackAPIs() },
      { name: 'File Integrity', fn: () => this.testFileIntegrity() },
      { name: 'Offline Detection', fn: () => this.testOfflineDetection() }
    ];
    
    for (const test of tests) {
      console.log(`\n🧪 Running ${test.name} test...`);
      try {
        await test.fn();
      } catch (error) {
        console.error(`❌ ${test.name} test failed:`, error);
      }
    }
    
    // Generate and display report
    const report = this.generateReport();
    
    console.log('\n🎉 Test Suite Complete!');
    console.log(`Overall Success Rate: ${report.successRate.toFixed(2)}%`);
    
    return report;
  }

  /**
   * Cleanup test environment
   */
  async cleanup() {
    console.log('\n🧹 Cleaning up test environment...');
    
    try {
      // Stop all recordings
      const activeRecordings = automatedRecordingService.getActiveRecordings();
      for (const recording of activeRecordings) {
        await automatedRecordingService.stopRecording(recording.cameraId);
      }
      
      // Disconnect from database
      await mongoose.disconnect();
      
      console.log('✅ Test environment cleaned up');
    } catch (error) {
      console.error('❌ Cleanup failed:', error);
    }
  }
}

// Main execution
async function main() {
  const tester = new PlaybackSystemTester();
  
  try {
    // Initialize
    const initialized = await tester.initialize();
    if (!initialized) {
      console.error('❌ Failed to initialize test environment');
      process.exit(1);
    }
    
    // Run tests
    const report = await tester.runAllTests();
    
    // Cleanup
    await tester.cleanup();
    
    // Exit with appropriate code
    process.exit(report.successRate >= 80 ? 0 : 1);
    
  } catch (error) {
    console.error('❌ Test execution failed:', error);
    await tester.cleanup();
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = PlaybackSystemTester; 