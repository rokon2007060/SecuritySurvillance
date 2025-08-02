const mongoose = require('mongoose');
const VideoRecordingController = require('./controllers/videoRecordingController');
const Camera = require('./models/Camera');
require('dotenv').config();

async function testRecordingSystem() {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/security_surveillance');
    console.log('✅ Connected to MongoDB Atlas');

    // Check if there are any cameras
    const cameras = await Camera.find();
    console.log(`📹 Found ${cameras.length} cameras in database`);

    if (cameras.length === 0) {
      console.log('❌ No cameras found. Creating a test camera...');
      
      // Create a test camera
      const testCamera = new Camera({
        name: 'Test Camera',
        location: 'Test Location',
        type: 'webcam',
        status: 'active',
        ipAddress: '192.168.1.100',
        streamConfig: {
          url: 'rtsp://test:test@192.168.1.100:554/stream',
          username: 'test',
          password: 'test'
        }
      });
      
      await testCamera.save();
      console.log('✅ Created test camera');
    }

    // Get the first camera
    const camera = await Camera.findOne();
    if (!camera) {
      console.log('❌ No cameras available for testing');
      return;
    }

    console.log(`🎬 Testing recording for camera: ${camera.name} (${camera._id})`);

    // Test starting a recording
    try {
      const result = await VideoRecordingController.startRecording(camera._id.toString());
      console.log('✅ Recording started:', result);
      
      // Wait a bit then stop the recording
      setTimeout(async () => {
        try {
          const stopResult = await VideoRecordingController.stopRecording(camera._id.toString());
          console.log('⏹️ Recording stopped:', stopResult);
          
          // Check if recordings exist
          const recordings = await VideoRecordingController.getRecordings(camera._id.toString());
          console.log(`📼 Found ${recordings.length} recordings for camera`);
          
          if (recordings.length > 0) {
            console.log('✅ Recording system is working!');
            console.log('Recordings:', recordings.map(r => ({
              id: r._id,
              filename: r.filename,
              duration: r.duration,
              status: r.status
            })));
          } else {
            console.log('❌ No recordings found - system may not be working');
          }
          
        } catch (error) {
          console.error('❌ Error stopping recording:', error);
        }
      }, 5000); // Wait 5 seconds
      
    } catch (error) {
      console.error('❌ Error starting recording:', error);
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    // Don't disconnect immediately to allow recording to complete
    setTimeout(() => {
      mongoose.disconnect();
      console.log('🔌 Disconnected from MongoDB');
    }, 10000);
  }
}

testRecordingSystem(); 