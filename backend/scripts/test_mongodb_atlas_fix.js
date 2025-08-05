const mongoose = require('mongoose');
const config = require('../config/config');
const VideoRecording = require('../models/VideoRecording');

/**
 * Test MongoDB Atlas Compatibility Fix
 * 
 * Tests the createOrUpdateContinuous method to ensure it works
 * with MongoDB Atlas without conflicts
 */
class MongoDBAtlasTester {
  constructor() {
    this.testResults = [];
  }

  async initialize() {
    try {
      console.log('🔧 Initializing MongoDB Atlas compatibility test...');
      
      // Connect to MongoDB Atlas
      await mongoose.connect(config.database.uri, config.database.options);
      console.log('✅ Connected to MongoDB Atlas');
      
      return true;
    } catch (error) {
      console.error('❌ Initialization failed:', error);
      return false;
    }
  }

  async testCreateOrUpdateContinuous() {
    console.log('\n🧪 Testing createOrUpdateContinuous method...');
    
    try {
      // Test 1: Create new continuous recording
      const testCameraId = new mongoose.Types.ObjectId();
      const testFilePath = '/test/path/continuous.mp4';
      const testOptions = {
        streamType: 'test_pattern',
        fallbackUsed: true,
        streamDescription: 'Test pattern fallback'
      };

      console.log('📝 Testing createOrUpdateContinuous with new recording...');
      
      const result = await VideoRecording.createOrUpdateContinuous(
        testCameraId, 
        testFilePath, 
        testOptions
      );

      this.testResults.push({
        test: 'Create new continuous recording',
        result: !!result,
        details: result ? 'Successfully created new continuous recording' : 'Failed to create continuous recording'
      });

      if (result) {
        console.log('✅ Created continuous recording:', {
          id: result._id,
          cameraId: result.cameraId,
          isContinuous: result.isContinuous,
          status: result.status,
          streamType: result.streamType
        });
      }

      // Test 2: Update existing continuous recording
      console.log('📝 Testing createOrUpdateContinuous with existing recording...');
      
      const updateResult = await VideoRecording.createOrUpdateContinuous(
        testCameraId, 
        '/test/path/updated.mp4', 
        { streamType: 'direct_device' }
      );

      this.testResults.push({
        test: 'Update existing continuous recording',
        result: !!updateResult,
        details: updateResult ? 'Successfully updated continuous recording' : 'Failed to update continuous recording'
      });

      if (updateResult) {
        console.log('✅ Updated continuous recording:', {
          id: updateResult._id,
          filePath: updateResult.filePath,
          streamType: updateResult.streamType,
          updatedAt: updateResult.updatedAt
        });
      }

      // Test 3: Test getContinuousRecording method
      console.log('📝 Testing getContinuousRecording method...');
      
      const foundRecording = await VideoRecording.getContinuousRecording(testCameraId);
      
      this.testResults.push({
        test: 'Get continuous recording',
        result: !!foundRecording,
        details: foundRecording ? 'Successfully retrieved continuous recording' : 'Failed to retrieve continuous recording'
      });

      if (foundRecording) {
        console.log('✅ Retrieved continuous recording:', {
          id: foundRecording._id,
          cameraId: foundRecording.cameraId,
          isContinuous: foundRecording.isContinuous,
          status: foundRecording.status
        });
      }

      // Cleanup test data
      await VideoRecording.deleteMany({ cameraId: testCameraId });
      console.log('🧹 Cleaned up test data');

      console.log('✅ MongoDB Atlas compatibility tests completed');
      return true;
    } catch (error) {
      console.error('❌ MongoDB Atlas compatibility test failed:', error);
      this.testResults.push({
        test: 'MongoDB Atlas compatibility',
        result: false,
        details: `Error: ${error.message}`
      });
      return false;
    }
  }

  generateReport() {
    console.log('\n📊 MongoDB Atlas Compatibility Test Report');
    console.log('==========================================');
    
    const passed = this.testResults.filter(r => r.result).length;
    const total = this.testResults.length;
    const percentage = ((passed / total) * 100).toFixed(2);
    
    console.log(`\nSuccess Rate: ${passed}/${total} (${percentage}%)`);
    
    this.testResults.forEach(result => {
      const status = result.result ? '✅' : '❌';
      console.log(`  ${status} ${result.test}: ${result.details}`);
    });
    
    if (percentage === '100.00') {
      console.log('\n🎉 Perfect! MongoDB Atlas compatibility issues are resolved.');
      console.log('✅ The enhanced playback system works correctly with MongoDB Atlas.');
    } else if (percentage >= '75.00') {
      console.log('\n✅ Good! Most MongoDB Atlas compatibility issues are resolved.');
      console.log('⚠️ Some minor issues may need attention.');
    } else {
      console.log('\n❌ Poor! Many MongoDB Atlas compatibility issues remain.');
      console.log('🚨 Significant issues need to be resolved.');
    }
  }

  async runAllTests() {
    console.log('🚀 Starting MongoDB Atlas Compatibility Tests...\n');
    
    const initialized = await this.initialize();
    if (!initialized) {
      console.error('❌ Failed to initialize MongoDB Atlas tests');
      return;
    }
    
    await this.testCreateOrUpdateContinuous();
    
    this.generateReport();
    
    await this.cleanup();
  }

  async cleanup() {
    try {
      await mongoose.disconnect();
      console.log('\n✅ MongoDB Atlas tests completed and cleaned up');
    } catch (error) {
      console.error('❌ Cleanup error:', error);
    }
  }
}

async function main() {
  const tester = new MongoDBAtlasTester();
  await tester.runAllTests();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = MongoDBAtlasTester; 