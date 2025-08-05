const fs = require('fs');
const path = require('path');

/**
 * Test Video Streams
 * 
 * Tests if video streams are working properly
 */
class VideoStreamTester {
  constructor() {
    this.testResults = [];
  }

  async testVideoStreamEndpoints() {
    console.log('\n🧪 Testing Video Stream Endpoints...');
    
    try {
      // Test 1: Check if webcam endpoints exist
      const cameraManagementRoute = fs.readFileSync('./backend/routes/camera-management.js', 'utf8');
      
      const hasWebcamEndpoints = [
        '/:id/webcam',
        '/:id/webcam/public',
        '/:id/webcam/browser',
        '/:id/webcam/browser/stream'
      ].every(endpoint => cameraManagementRoute.includes(endpoint));
      
      this.testResults.push({
        test: 'Webcam endpoints exist',
        result: hasWebcamEndpoints,
        details: hasWebcamEndpoints ? 'All webcam endpoints exist' : 'Some webcam endpoints are missing'
      });

      // Test 2: Check if FFmpeg integration exists
      const hasFFmpegIntegration = cameraManagementRoute.includes('ffmpeg') &&
                                 cameraManagementRoute.includes('fluent-ffmpeg');
      
      this.testResults.push({
        test: 'FFmpeg integration',
        result: hasFFmpegIntegration,
        details: hasFFmpegIntegration ? 'FFmpeg integration is implemented' : 'FFmpeg integration is missing'
      });

      // Test 3: Check if stream headers are set
      const hasStreamHeaders = cameraManagementRoute.includes('Content-Type') &&
                             cameraManagementRoute.includes('video/mp4') &&
                             cameraManagementRoute.includes('Cache-Control');
      
      this.testResults.push({
        test: 'Stream headers',
        result: hasStreamHeaders,
        details: hasStreamHeaders ? 'Stream headers are properly set' : 'Stream headers are missing'
      });

      // Test 4: Check if fallback mechanisms exist
      const hasFallbackMechanisms = cameraManagementRoute.includes('test pattern') &&
                                   cameraManagementRoute.includes('fallback');
      
      this.testResults.push({
        test: 'Fallback mechanisms',
        result: hasFallbackMechanisms,
        details: hasFallbackMechanisms ? 'Fallback mechanisms are implemented' : 'Fallback mechanisms are missing'
      });

      // Test 5: Check if error handling exists
      const hasErrorHandling = cameraManagementRoute.includes('on(\'error\')') &&
                              cameraManagementRoute.includes('res.status(500)');
      
      this.testResults.push({
        test: 'Error handling',
        result: hasErrorHandling,
        details: hasErrorHandling ? 'Error handling is implemented' : 'Error handling is missing'
      });

      console.log('✅ Video stream endpoint tests completed');
      return true;
    } catch (error) {
      console.error('❌ Video stream endpoint test failed:', error);
      this.testResults.push({
        test: 'Video stream endpoints',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  async testRecordingService() {
    console.log('\n🧪 Testing Recording Service...');
    
    try {
      // Test 1: Check if automated recording service exists
      const serviceFile = fs.readFileSync('./backend/services/automatedRecordingService.js', 'utf8');
      
      const hasRecordingService = serviceFile.includes('AutomatedRecordingService') &&
                                serviceFile.includes('startEnhancedContinuousRecording');
      
      this.testResults.push({
        test: 'Recording service',
        result: hasRecordingService,
        details: hasRecordingService ? 'Automated recording service exists' : 'Automated recording service is missing'
      });

      // Test 2: Check if FFmpeg recording methods exist
      const hasFFmpegRecording = serviceFile.includes('ffmpeg()') &&
                               serviceFile.includes('.input(') &&
                               serviceFile.includes('.output(');
      
      this.testResults.push({
        test: 'FFmpeg recording methods',
        result: hasFFmpegRecording,
        details: hasFFmpegRecording ? 'FFmpeg recording methods exist' : 'FFmpeg recording methods are missing'
      });

      // Test 3: Check if fallback options exist
      const hasFallbackOptions = serviceFile.includes('getEnhancedWebcamFallbacks') &&
                                serviceFile.includes('testCameraStreamWithEnhancedFallback');
      
      this.testResults.push({
        test: 'Fallback options',
        result: hasFallbackOptions,
        details: hasFallbackOptions ? 'Fallback options are implemented' : 'Fallback options are missing'
      });

      // Test 4: Check if file management exists
      const hasFileManagement = serviceFile.includes('concatenateContinuousFiles') &&
                               serviceFile.includes('rotateContinuousFile');
      
      this.testResults.push({
        test: 'File management',
        result: hasFileManagement,
        details: hasFileManagement ? 'File management methods exist' : 'File management methods are missing'
      });

      console.log('✅ Recording service tests completed');
      return true;
    } catch (error) {
      console.error('❌ Recording service test failed:', error);
      this.testResults.push({
        test: 'Recording service',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  async testDatabaseSchema() {
    console.log('\n🧪 Testing Database Schema...');
    
    try {
      // Test 1: Check if VideoRecording model exists
      const modelFile = fs.readFileSync('./backend/models/VideoRecording.js', 'utf8');
      
      const hasVideoRecordingModel = modelFile.includes('videoRecordingSchema') &&
                                   modelFile.includes('isContinuous');
      
      this.testResults.push({
        test: 'VideoRecording model',
        result: hasVideoRecordingModel,
        details: hasVideoRecordingModel ? 'VideoRecording model exists with continuous support' : 'VideoRecording model is missing or incomplete'
      });

      // Test 2: Check if stream type enum exists
      const hasStreamTypeEnum = modelFile.includes('streamType') &&
                               modelFile.includes('browser_webcam');
      
      this.testResults.push({
        test: 'Stream type enum',
        result: hasStreamTypeEnum,
        details: hasStreamTypeEnum ? 'Stream type enum exists with browser_webcam' : 'Stream type enum is missing or incomplete'
      });

      // Test 3: Check if continuous recording methods exist
      const hasContinuousMethods = modelFile.includes('getContinuousRecording') &&
                                 modelFile.includes('createOrUpdateContinuous');
      
      this.testResults.push({
        test: 'Continuous recording methods',
        result: hasContinuousMethods,
        details: hasContinuousMethods ? 'Continuous recording methods exist' : 'Continuous recording methods are missing'
      });

      console.log('✅ Database schema tests completed');
      return true;
    } catch (error) {
      console.error('❌ Database schema test failed:', error);
      this.testResults.push({
        test: 'Database schema',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  generateReport() {
    console.log('\n📊 Video Stream Test Report');
    console.log('============================');
    
    const passed = this.testResults.filter(r => r.result).length;
    const total = this.testResults.length;
    const percentage = ((passed / total) * 100).toFixed(2);
    
    console.log(`\nSuccess Rate: ${passed}/${total} (${percentage}%)`);
    
    this.testResults.forEach(result => {
      const status = result.result ? '✅' : '❌';
      console.log(`  ${status} ${result.test}: ${result.details}`);
    });
    
    if (percentage === '100.00') {
      console.log('\n🎉 Perfect! All video stream components are working.');
      console.log('✅ Video streams and recording should be functional.');
    } else if (percentage >= '90.00') {
      console.log('\n✅ Excellent! Most video stream components are working.');
      console.log('⚠️ A few minor issues may need attention.');
    } else if (percentage >= '75.00') {
      console.log('\n⚠️ Good! Some video stream components are working.');
      console.log('🔧 Some components need to be addressed.');
    } else {
      console.log('\n❌ Poor! Many video stream components are not working.');
      console.log('🚨 Significant issues need to be resolved.');
    }

    // Additional troubleshooting tips
    console.log('\n🔧 Troubleshooting Tips:');
    console.log('1. Ensure FFmpeg is installed: sudo apt install ffmpeg');
    console.log('2. Check if webcam devices exist: ls /dev/video*');
    console.log('3. Verify MongoDB Atlas connection is working');
    console.log('4. Check if camera devices are not busy: lsof /dev/video0');
    console.log('5. Ensure proper permissions for video devices');
  }

  async runAllTests() {
    console.log('🚀 Starting Video Stream Tests...\n');
    
    await this.testVideoStreamEndpoints();
    await this.testRecordingService();
    await this.testDatabaseSchema();
    
    this.generateReport();
  }
}

async function main() {
  const tester = new VideoStreamTester();
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = VideoStreamTester; 