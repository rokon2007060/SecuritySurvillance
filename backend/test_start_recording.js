const mongoose = require('mongoose');
const path = require('path');

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/security_surveillance', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

async function testRecording() {
  try {
    console.log('🔍 Testing recording system...');
    
    // Import the automated recording service
    const automatedRecordingService = require('./backend/services/automatedRecordingService');
    
    // Initialize the service
    await automatedRecordingService.initialize();
    
    console.log('✅ Automated recording service initialized');
    
    // Check if there are any active recordings
    const activeRecordings = automatedRecordingService.getActiveRecordings();
    console.log(`📹 Active recordings: ${activeRecordings.length}`);
    
    // Get service status
    const status = automatedRecordingService.getServiceStatus();
    console.log('📊 Service status:', status);
    
    // Try to start a recording for a specific camera
    const cameraId = '6894b075c444e1e0c13cc51f';
    
    console.log(`🎥 Attempting to start recording for camera: ${cameraId}`);
    
    try {
      const result = await automatedRecordingService.startEnhancedContinuousRecording(cameraId);
      console.log('✅ Recording started:', result);
    } catch (error) {
      console.error('❌ Failed to start recording:', error.message);
      
      // Try to get more information about the camera
      const Camera = require('./backend/models/Camera');
      const camera = await Camera.findById(cameraId);
      
      if (camera) {
        console.log('📷 Camera found:', {
          name: camera.name,
          type: camera.type,
          status: camera.status
        });
      } else {
        console.log('❌ Camera not found in database');
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing recording:', error);
  } finally {
    mongoose.connection.close();
  }
}

testRecording(); 