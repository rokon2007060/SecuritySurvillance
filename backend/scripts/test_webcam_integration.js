const mongoose = require('mongoose');
const config = require('../config/config');
const automatedRecordingService = require('../services/automatedRecordingService');
const Camera = require('../models/Camera');
const VideoRecording = require('../models/VideoRecording');

/**
 * Test WebcamManager Integration
 * 
 * Tests the integration of webcamManager.js methodology with the enhanced playback system
 */
class WebcamIntegrationTester {
  constructor() {
    this.testResults = [];
  }

  async initialize() {
    try {
      console.log('🔧 Initializing webcam integration test...');
      
      // Connect to MongoDB Atlas
      await mongoose.connect(config.database.uri, config.database.options);
      console.log('✅ Connected to MongoDB Atlas');
      
      // Initialize automated recording service
      await automatedRecordingService.initialize();
      console.log('✅ Automated recording service initialized');
      
      return true;
    } catch (error) {
      console.error('❌ Initialization failed:', error);
      return false;
    }
  }

  async testWebcamFallbackIntegration() {
    console.log('\n🧪 Testing Webcam Fallback Integration...');
    
    try {
      // Test 1: Check if browser_webcam is in streamType enum
      const schema = VideoRecording.schema.obj;
      const hasBrowserWebcam = schema.streamType.enum.includes('browser_webcam');
      
      this.testResults.push({
        test: 'Browser webcam stream type support',
        result: hasBrowserWebcam,
        details: hasBrowserWebcam ? 'Browser webcam stream type is supported' : 'Browser webcam stream type is missing'
      });

      // Test 2: Check if enhanced fallback methods exist
      const hasEnhancedMethods = [
        'getEnhancedWebcamFallbacks',
        'testCameraStreamWithEnhancedFallback',
        'createBrowserWebcamStream'
      ].every(method => typeof automatedRecordingService[method] === 'function');
      
      this.testResults.push({
        test: 'Enhanced webcam fallback methods',
        result: hasEnhancedMethods,
        details: hasEnhancedMethods ? 'All enhanced webcam fallback methods exist' : 'Some enhanced methods are missing'
      });

      // Test 3: Test enhanced fallback options
      const testCamera = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Test Webcam Camera',
        type: 'webcam',
        streamConfig: { linuxDevice: '/dev/video0' }
      };

      const fallbackOptions = await automatedRecordingService.getEnhancedWebcamFallbacks(testCamera);
      const hasBrowserWebcamOption = fallbackOptions.some(option => option.type === 'browser_webcam');
      
      this.testResults.push({
        test: 'Browser webcam fallback option',
        result: hasBrowserWebcamOption,
        details: hasBrowserWebcamOption ? 'Browser webcam is included in fallback options' : 'Browser webcam is missing from fallback options'
      });

      // Test 4: Check fallback priority order
      const browserWebcamOption = fallbackOptions.find(option => option.type === 'browser_webcam');
      const hasCorrectPriority = browserWebcamOption && browserWebcamOption.priority === 2;
      
      this.testResults.push({
        test: 'Browser webcam priority order',
        result: hasCorrectPriority,
        details: hasCorrectPriority ? 'Browser webcam has correct priority (2)' : 'Browser webcam has incorrect priority'
      });

      // Test 5: Test browser webcam stream creation
      const browserStream = await automatedRecordingService.createBrowserWebcamStream(testCamera._id);
      const canCreateBrowserStream = browserStream && browserStream.success;
      
      this.testResults.push({
        test: 'Browser webcam stream creation',
        result: canCreateBrowserStream,
        details: canCreateBrowserStream ? 'Browser webcam stream can be created' : 'Browser webcam stream creation failed'
      });

      console.log('✅ Webcam fallback integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Webcam fallback integration test failed:', error);
      this.testResults.push({
        test: 'Webcam fallback integration',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  async testBackendAPIIntegration() {
    console.log('\n🧪 Testing Backend API Integration...');
    
    try {
      // Test 1: Check if browser webcam routes exist
      const fs = require('fs');
      const cameraManagementRoute = fs.readFileSync('./backend/routes/camera-management.js', 'utf8');
      
      const hasBrowserWebcamRoutes = [
        '/:id/webcam/browser',
        '/:id/webcam/browser/stream'
      ].every(route => cameraManagementRoute.includes(route));
      
      this.testResults.push({
        test: 'Browser webcam API routes',
        result: hasBrowserWebcamRoutes,
        details: hasBrowserWebcamRoutes ? 'All browser webcam API routes exist' : 'Some browser webcam routes are missing'
      });

      // Test 2: Check if browser webcam headers are implemented
      const hasBrowserWebcamHeaders = cameraManagementRoute.includes('X-Browser-Webcam') &&
                                    cameraManagementRoute.includes('X-Camera-Id');
      
      this.testResults.push({
        test: 'Browser webcam API headers',
        result: hasBrowserWebcamHeaders,
        details: hasBrowserWebcamHeaders ? 'Browser webcam API headers are implemented' : 'Browser webcam API headers are missing'
      });

      // Test 3: Check if POST endpoint for receiving stream data exists
      const hasPostEndpoint = cameraManagementRoute.includes('POST') &&
                            cameraManagementRoute.includes('/webcam/browser/stream');
      
      this.testResults.push({
        test: 'Browser webcam POST endpoint',
        result: hasPostEndpoint,
        details: hasPostEndpoint ? 'Browser webcam POST endpoint exists' : 'Browser webcam POST endpoint is missing'
      });

      console.log('✅ Backend API integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Backend API integration test failed:', error);
      this.testResults.push({
        test: 'Backend API integration',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  async testFrontendIntegration() {
    console.log('\n🧪 Testing Frontend Integration...');
    
    try {
      // Test 1: Check if webcamRecordingService exists
      const fs = require('fs');
      const webcamRecordingService = fs.readFileSync('./frontend/src/services/webcamRecordingService.js', 'utf8');
      
      const hasWebcamRecordingService = webcamRecordingService.includes('WebcamRecordingService') &&
                                      webcamRecordingService.includes('webcamManager');
      
      this.testResults.push({
        test: 'Webcam recording service',
        result: hasWebcamRecordingService,
        details: hasWebcamRecordingService ? 'Webcam recording service exists and integrates webcamManager' : 'Webcam recording service is missing or incomplete'
      });

      // Test 2: Check if MediaRecorder integration exists
      const hasMediaRecorder = webcamRecordingService.includes('MediaRecorder') &&
                              webcamRecordingService.includes('sendChunkToBackend');
      
      this.testResults.push({
        test: 'MediaRecorder integration',
        result: hasMediaRecorder,
        details: hasMediaRecorder ? 'MediaRecorder integration is implemented' : 'MediaRecorder integration is missing'
      });

      // Test 3: Check if stream management methods exist
      const hasStreamManagement = webcamRecordingService.includes('startBrowserWebcamRecording') &&
                                webcamRecordingService.includes('stopBrowserWebcamRecording') &&
                                webcamRecordingService.includes('getBrowserWebcamRecordingStatus');
      
      this.testResults.push({
        test: 'Stream management methods',
        result: hasStreamManagement,
        details: hasStreamManagement ? 'All stream management methods exist' : 'Some stream management methods are missing'
      });

      console.log('✅ Frontend integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Frontend integration test failed:', error);
      this.testResults.push({
        test: 'Frontend integration',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  generateReport() {
    console.log('\n📊 Webcam Integration Test Report');
    console.log('==================================');
    
    const passed = this.testResults.filter(r => r.result).length;
    const total = this.testResults.length;
    const percentage = ((passed / total) * 100).toFixed(2);
    
    console.log(`\nSuccess Rate: ${passed}/${total} (${percentage}%)`);
    
    this.testResults.forEach(result => {
      const status = result.result ? '✅' : '❌';
      console.log(`  ${status} ${result.test}: ${result.details}`);
    });
    
    if (percentage === '100.00') {
      console.log('\n🎉 Perfect! WebcamManager integration is complete.');
      console.log('✅ The enhanced playback system fully integrates webcamManager.js methodology.');
    } else if (percentage >= '90.00') {
      console.log('\n✅ Excellent! Most webcamManager integration is complete.');
      console.log('⚠️ A few minor integration points may need attention.');
    } else if (percentage >= '75.00') {
      console.log('\n⚠️ Good! Some webcamManager integration is complete.');
      console.log('🔧 Some integration points need to be addressed.');
    } else {
      console.log('\n❌ Poor! Many webcamManager integration issues remain.');
      console.log('🚨 Significant integration issues need to be resolved.');
    }
  }

  async runAllTests() {
    console.log('🚀 Starting WebcamManager Integration Tests...\n');
    
    const initialized = await this.initialize();
    if (!initialized) {
      console.error('❌ Failed to initialize webcam integration tests');
      return;
    }
    
    await this.testWebcamFallbackIntegration();
    await this.testBackendAPIIntegration();
    await this.testFrontendIntegration();
    
    this.generateReport();
    
    await this.cleanup();
  }

  async cleanup() {
    try {
      await mongoose.disconnect();
      console.log('\n✅ Webcam integration tests completed and cleaned up');
    } catch (error) {
      console.error('❌ Cleanup error:', error);
    }
  }
}

async function main() {
  const tester = new WebcamIntegrationTester();
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = WebcamIntegrationTester; 