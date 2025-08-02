const mongoose = require('mongoose');
const VideoRecording = require('./models/VideoRecording');
const Camera = require('./models/Camera');
require('dotenv').config();

async function createSimpleTestRecording() {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas');

    // Get the first camera
    const camera = await Camera.findOne();
    if (!camera) {
      console.log('❌ No cameras found');
      return;
    }

    console.log(`📹 Using camera: ${camera.name} (${camera._id})`);

    // Create multiple test recording entries
    const testRecordings = [];
    
    for (let i = 1; i <= 5; i++) {
      const timestamp = Date.now() - (i * 60000); // Each recording 1 minute apart
      const testRecording = new VideoRecording({
        cameraId: camera._id,
        recordingId: `test_${camera._id}_${timestamp}_${i}`,
        filename: `test_recording_${timestamp}_${i}.mp4`,
        fileId: new mongoose.Types.ObjectId(),
        startTime: new Date(timestamp),
        endTime: new Date(timestamp + 60000), // 1 minute duration
        duration: 60, // 60 seconds
        fileSize: 1024 * 1024 * 5, // 5MB dummy size
        resolution: {
          width: 1280,
          height: 720
        },
        fps: 30,
        bitrate: 1000,
        format: 'mp4',
        status: 'completed',
        isActive: true
      });

      await testRecording.save();
      testRecordings.push(testRecording);
      
      console.log(`✅ Created test recording ${i}:`, {
        id: testRecording._id,
        recordingId: testRecording.recordingId,
        filename: testRecording.filename,
        duration: testRecording.duration,
        status: testRecording.status,
        startTime: testRecording.startTime
      });
    }

    console.log(`📼 Created ${testRecordings.length} test recordings for playback testing!`);
    console.log('🎬 You can now test the playback functionality in the frontend.');
    
    // List all recordings for this camera
    const allRecordings = await VideoRecording.find({ cameraId: camera._id, isActive: true });
    console.log(`📊 Total recordings for camera: ${allRecordings.length}`);

  } catch (error) {
    console.error('❌ Error creating test recordings:', error);
  } finally {
    mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

createSimpleTestRecording(); 