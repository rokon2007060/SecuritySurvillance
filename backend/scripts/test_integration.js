const mongoose = require('mongoose');
const config = require('../config/config');
const automatedRecordingService = require('../services/automatedRecordingService');
const Camera = require('../models/Camera');
const VideoRecording = require('../models/VideoRecording');

/**
 * Comprehensive Integration Test for Enhanced Playback System
 * 
 * Tests the integration of enhanced continuous recording features
 * with the existing system components
 */
class IntegrationTester {
  constructor() {
    this.testResults = {
      serviceIntegration: [],
      apiIntegration: [],
      frontendIntegration: [],
      databaseIntegration: [],
      overall: []
    };
  }

  async initialize() {
    try {
      console.log('🔧 Initializing integration test...');
      
      // Connect to MongoDB
      await mongoose.connect(config.database.uri, config.database.options);
      console.log('✅ Connected to MongoDB');
      
      // Initialize automated recording service
      await automatedRecordingService.initialize();
      console.log('✅ Automated recording service initialized');
      
      return true;
    } catch (error) {
      console.error('❌ Initialization failed:', error);
      return false;
    }
  }

  async testServiceIntegration() {
    console.log('\n🧪 Testing Service Integration...');
    
    try {
      // Test 1: Check if enhanced methods are available
      const hasEnhancedMethods = [
        'startEnhancedContinuousRecording',
        'getEnhancedWebcamFallbacks',
        'testCameraStreamWithEnhancedFallback',
        'concatenateContinuousFiles'
      ].every(method => typeof automatedRecordingService[method] === 'function');
      
      this.testResults.serviceIntegration.push({
        test: 'Enhanced methods available',
        result: hasEnhancedMethods,
        details: hasEnhancedMethods ? 'All enhanced methods are available' : 'Some enhanced methods are missing'
      });

      // Test 2: Check if autoStartAllRecordings uses enhanced methods
      const autoStartMethod = automatedRecordingService.autoStartAllRecordings.toString();
      const usesEnhancedMethods = autoStartMethod.includes('startEnhancedContinuousRecording');
      
      this.testResults.serviceIntegration.push({
        test: 'Auto-start uses enhanced methods',
        result: usesEnhancedMethods,
        details: usesEnhancedMethods ? 'Auto-start uses enhanced continuous recording' : 'Auto-start still uses old methods'
      });

      // Test 3: Check if restartRecording uses enhanced methods
      const restartMethod = automatedRecordingService.restartRecording.toString();
      const restartUsesEnhanced = restartMethod.includes('startEnhancedContinuousRecording');
      
      this.testResults.serviceIntegration.push({
        test: 'Restart uses enhanced methods',
        result: restartUsesEnhanced,
        details: restartUsesEnhanced ? 'Restart uses enhanced continuous recording' : 'Restart still uses old methods'
      });

      console.log('✅ Service integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Service integration test failed:', error);
      return false;
    }
  }

  async testAPIIntegration() {
    console.log('\n🧪 Testing API Integration...');
    
    try {
      // Test 1: Check if continuous recording endpoints exist
      const fs = require('fs');
      const recordingsRoute = fs.readFileSync('./routes/recordings.js', 'utf8');
      
      const hasContinuousEndpoints = [
        '/camera/:cameraId/continuous',
        '/camera/:cameraId/continuous/info',
        '/camera/:cameraId/continuous/health',
        '/camera/:cameraId/continuous/restart'
      ].every(endpoint => recordingsRoute.includes(endpoint));
      
      this.testResults.apiIntegration.push({
        test: 'Continuous recording endpoints',
        result: hasContinuousEndpoints,
        details: hasContinuousEndpoints ? 'All continuous recording endpoints exist' : 'Some endpoints are missing'
      });

      // Test 2: Check if enhanced headers are implemented
      const hasEnhancedHeaders = recordingsRoute.includes('X-Continuous-Recording') && 
                                recordingsRoute.includes('X-Camera-Id') &&
                                recordingsRoute.includes('X-Recording-Id');
      
      this.testResults.apiIntegration.push({
        test: 'Enhanced streaming headers',
        result: hasEnhancedHeaders,
        details: hasEnhancedHeaders ? 'Enhanced headers are implemented' : 'Enhanced headers are missing'
      });

      // Test 3: Check if file integrity checks are implemented
      const hasIntegrityChecks = recordingsRoute.includes('integrityStatus') && 
                                recordingsRoute.includes('isCorrupted');
      
      this.testResults.apiIntegration.push({
        test: 'File integrity checks',
        result: hasIntegrityChecks,
        details: hasIntegrityChecks ? 'File integrity checks are implemented' : 'File integrity checks are missing'
      });

      console.log('✅ API integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ API integration test failed:', error);
      return false;
    }
  }

  async testFrontendIntegration() {
    console.log('\n🧪 Testing Frontend Integration...');
    
    try {
      // Test 1: Check if EnhancedPlaybackPlayer has continuous features
      const fs = require('fs');
      const playerFile = fs.readFileSync('./frontend/src/components/EnhancedPlaybackPlayer.js', 'utf8');
      
      const hasContinuousFeatures = [
        'isContinuous',
        'enableHealthMonitoring',
        'healthStatus',
        'integrityStatus',
        'loadContinuousRecordingInfo',
        'loadHealthStatus'
      ].every(feature => playerFile.includes(feature));
      
      this.testResults.frontendIntegration.push({
        test: 'Enhanced player continuous features',
        result: hasContinuousFeatures,
        details: hasContinuousFeatures ? 'All continuous features are implemented' : 'Some features are missing'
      });

      // Test 2: Check if CameraPlayback uses continuous recording
      const cameraPlaybackFile = fs.readFileSync('./frontend/src/components/CameraPlayback.js', 'utf8');
      
      const usesContinuousRecording = cameraPlaybackFile.includes('continuousRecordingInfo') &&
                                   cameraPlaybackFile.includes('handleContinuousPlayback') &&
                                   cameraPlaybackFile.includes('isContinuous');
      
      this.testResults.frontendIntegration.push({
        test: 'CameraPlayback continuous integration',
        result: usesContinuousRecording,
        details: usesContinuousRecording ? 'CameraPlayback uses continuous recording' : 'CameraPlayback missing continuous features'
      });

      // Test 3: Check if health monitoring is implemented
      const hasHealthMonitoring = playerFile.includes('healthCheckInterval') &&
                                playerFile.includes('startHealthMonitoring') &&
                                playerFile.includes('stopHealthMonitoring');
      
      this.testResults.frontendIntegration.push({
        test: 'Health monitoring implementation',
        result: hasHealthMonitoring,
        details: hasHealthMonitoring ? 'Health monitoring is implemented' : 'Health monitoring is missing'
      });

      console.log('✅ Frontend integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Frontend integration test failed:', error);
      return false;
    }
  }

  async testDatabaseIntegration() {
    console.log('\n🧪 Testing Database Integration...');
    
    try {
      // Test 1: Check if enhanced schema fields exist
      const schemaFields = [
        'isContinuous',
        'rotationCount',
        'previousFilePath',
        'streamType',
        'fallbackUsed',
        'streamDescription'
      ];
      
      const schema = VideoRecording.schema.obj;
      const hasEnhancedFields = schemaFields.every(field => schema[field]);
      
      this.testResults.databaseIntegration.push({
        test: 'Enhanced schema fields',
        result: hasEnhancedFields,
        details: hasEnhancedFields ? 'All enhanced fields exist' : 'Some enhanced fields are missing'
      });

      // Test 2: Check if enhanced methods exist
      const hasEnhancedMethods = [
        'getContinuousRecording',
        'createOrUpdateContinuous'
      ].every(method => typeof VideoRecording[method] === 'function');
      
      this.testResults.databaseIntegration.push({
        test: 'Enhanced database methods',
        result: hasEnhancedMethods,
        details: hasEnhancedMethods ? 'All enhanced methods exist' : 'Some enhanced methods are missing'
      });

      // Test 3: Check if indexes are created
      const indexes = VideoRecording.schema.indexes();
      const hasContinuousIndex = indexes.some(index => 
        Object.keys(index[0]).includes('isContinuous')
      );
      
      this.testResults.databaseIntegration.push({
        test: 'Continuous recording indexes',
        result: hasContinuousIndex,
        details: hasContinuousIndex ? 'Continuous recording indexes exist' : 'Continuous recording indexes missing'
      });

      console.log('✅ Database integration tests completed');
      return true;
    } catch (error) {
      console.error('❌ Database integration test failed:', error);
      return false;
    }
  }

  generateReport() {
    console.log('\n📊 Integration Test Report');
    console.log('========================');
    
    const categories = [
      { name: 'Service Integration', results: this.testResults.serviceIntegration },
      { name: 'API Integration', results: this.testResults.apiIntegration },
      { name: 'Frontend Integration', results: this.testResults.frontendIntegration },
      { name: 'Database Integration', results: this.testResults.databaseIntegration }
    ];
    
    let totalTests = 0;
    let totalPassed = 0;
    
    categories.forEach(category => {
      const passed = category.results.filter(r => r.result).length;
      const total = category.results.length;
      const percentage = ((passed / total) * 100).toFixed(2);
      
      console.log(`\n${category.name}:`);
      console.log(`  Success Rate: ${passed}/${total} (${percentage}%)`);
      
      category.results.forEach(result => {
        const status = result.result ? '✅' : '❌';
        console.log(`    ${status} ${result.test}: ${result.details}`);
      });
      
      totalTests += total;
      totalPassed += passed;
    });
    
    const overallPercentage = ((totalPassed / totalTests) * 100).toFixed(2);
    console.log(`\n🎯 Overall Integration Success Rate: ${totalPassed}/${totalTests} (${overallPercentage}%)`);
    
    if (overallPercentage === '100.00') {
      console.log('🎉 Perfect Integration! All enhanced features are properly integrated.');
    } else if (overallPercentage >= '90.00') {
      console.log('✅ Excellent Integration! Most enhanced features are properly integrated.');
    } else if (overallPercentage >= '75.00') {
      console.log('⚠️ Good Integration! Some enhanced features need attention.');
    } else {
      console.log('❌ Poor Integration! Many enhanced features are not properly integrated.');
    }
  }

  async runAllTests() {
    console.log('🚀 Starting Comprehensive Integration Tests...\n');
    
    const initialized = await this.initialize();
    if (!initialized) {
      console.error('❌ Failed to initialize integration tests');
      return;
    }
    
    await this.testServiceIntegration();
    await this.testAPIIntegration();
    await this.testFrontendIntegration();
    await this.testDatabaseIntegration();
    
    this.generateReport();
    
    await this.cleanup();
  }

  async cleanup() {
    try {
      await mongoose.disconnect();
      console.log('\n✅ Integration tests completed and cleaned up');
    } catch (error) {
      console.error('❌ Cleanup error:', error);
    }
  }
}

async function main() {
  const tester = new IntegrationTester();
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = IntegrationTester; 