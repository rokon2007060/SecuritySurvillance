const mongoose = require('mongoose');
const recordingSchedulerService = require('./services/recordingSchedulerService');
const VideoRecordingController = require('./controllers/videoRecordingController');
const Camera = require('./models/Camera');
require('dotenv').config();

async function startAutoRecordings() {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas');

    // Get all cameras
    const cameras = await Camera.find();
    console.log(`📹 Found ${cameras.length} cameras in database`);

    if (cameras.length === 0) {
      console.log('❌ No cameras found in database');
      return;
    }

    console.log('🎬 Starting automatic recordings for all cameras...');

    // Start recording for each camera
    for (const camera of cameras) {
      try {
        console.log(`\n🎬 Processing camera: ${camera.name} (${camera._id})`);
        
        // Check if camera is active
        if (camera.status !== 'active') {
          console.log(`⚠️ Camera ${camera.name} is not active, skipping...`);
          continue;
        }

        // Start recording for this camera
        const result = await VideoRecordingController.startRecording(camera._id.toString());
        
        if (result.success) {
          console.log(`✅ Started recording for camera ${camera.name}`);
        } else {
          console.log(`⚠️ Failed to start recording for camera ${camera.name}: ${result.message}`);
        }

        // Wait a bit between cameras
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error) {
        console.error(`❌ Error processing camera ${camera.name}:`, error);
      }
    }

    // Initialize the recording scheduler
    console.log('\n🔄 Initializing recording scheduler...');
    const schedulerResult = await recordingSchedulerService.initializeRecordingSchedules();
    console.log('✅ Recording scheduler initialized:', schedulerResult);

    // Check recordings after a delay
    setTimeout(async () => {
      console.log('\n📊 Checking recordings status...');
      
      for (const camera of cameras) {
        try {
          const recordings = await VideoRecordingController.getRecordings(camera._id.toString());
          console.log(`📼 Camera ${camera.name}: ${recordings.length} recordings`);
          
          if (recordings.length > 0) {
            console.log(`  ✅ Latest recording: ${recordings[0].filename} (${recordings[0].duration}s)`);
          } else {
            console.log(`  ⚠️ No recordings found for camera ${camera.name}`);
          }
        } catch (error) {
          console.error(`❌ Error checking recordings for camera ${camera.name}:`, error);
        }
      }

      console.log('\n🎬 Automatic recording setup complete!');
      console.log('📱 You can now test the playback functionality in the frontend.');
      
    }, 5000); // Wait 5 seconds

  } catch (error) {
    console.error('❌ Error starting auto recordings:', error);
  } finally {
    // Don't disconnect immediately to allow recordings to complete
    setTimeout(() => {
      mongoose.disconnect();
      console.log('🔌 Disconnected from MongoDB');
    }, 15000);
  }
}

startAutoRecordings(); 