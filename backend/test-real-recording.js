const mongoose = require('mongoose');
const VideoRecordingController = require('./controllers/videoRecordingController');
const Camera = require('./models/Camera');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function testRealRecording() {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas');

    // Get the first camera
    const camera = await Camera.findOne({ status: 'active' });
    if (!camera) {
      console.log('❌ No active cameras found');
      return;
    }

    console.log(`📹 Testing real recording for camera: ${camera.name} (${camera._id})`);

    // Create temp directory
    const tempDir = path.join(__dirname, 'uploads/temp/recordings');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Test 1: Create a real video file using FFmpeg testsrc
    console.log('\n🎬 Test 1: Creating real video file...');
    
    const { spawn } = require('child_process');
    const testVideoPath = path.join(tempDir, `test_real_video_${Date.now()}.mp4`);
    
    const ffmpeg = spawn('ffmpeg', [
      '-f', 'lavfi',
      '-i', 'testsrc=duration=10:size=1280x720:rate=30',
      '-f', 'lavfi',
      '-i', 'sine=frequency=1000:duration=10',
      '-c:v', 'libx264',
      '-c:a', 'aac',
      '-shortest',
      testVideoPath
    ]);

    ffmpeg.on('close', async (code) => {
      if (code === 0) {
        console.log('✅ Created real test video file:', testVideoPath);
        
        // Check file size
        const stats = fs.statSync(testVideoPath);
        console.log(`📊 Video file size: ${stats.size} bytes`);
        
        // Test 2: Upload to GridFS
        console.log('\n🎬 Test 2: Uploading to GridFS...');
        
        const { GridFSBucket } = require('mongodb');
        const bucket = new GridFSBucket(mongoose.connection.db, {
          bucketName: 'videoRecordings'
        });

        const filename = `test_real_${Date.now()}.mp4`;
        const uploadStream = bucket.openUploadStream(filename, {
          metadata: {
            cameraId: camera._id.toString(),
            testRecording: true,
            originalName: filename
          }
        });

        const readStream = fs.createReadStream(testVideoPath);
        
        uploadStream.on('finish', async (file) => {
          console.log('✅ Uploaded to GridFS:', {
            fileId: file._id,
            filename: file.filename,
            size: file.length
          });
          
          // Test 3: Create recording entry
          console.log('\n🎬 Test 3: Creating recording entry...');
          
          const VideoRecording = require('./models/VideoRecording');
          const recording = new VideoRecording({
            cameraId: camera._id,
            recordingId: `real_test_${camera._id}_${Date.now()}`,
            filename: filename,
            fileId: file._id,
            startTime: new Date(Date.now() - 10000), // 10 seconds ago
            endTime: new Date(),
            duration: 10,
            fileSize: file.length,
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

          await recording.save();
          console.log('✅ Created recording entry:', {
            id: recording._id,
            filename: recording.filename,
            duration: recording.duration,
            fileSize: recording.fileSize
          });

          // Test 4: Verify we can retrieve the recording
          console.log('\n🎬 Test 4: Testing retrieval...');
          
          const recordings = await VideoRecordingController.getRecordings(camera._id.toString());
          console.log(`📼 Found ${recordings.length} recordings for camera`);
          
          if (recordings.length > 0) {
            const latestRecording = recordings[0];
            console.log('✅ Latest recording:', {
              id: latestRecording._id,
              filename: latestRecording.filename,
              duration: latestRecording.duration,
              status: latestRecording.status
            });
          }

          // Clean up
          fs.unlinkSync(testVideoPath);
          console.log('🧹 Cleaned up temp file');
          
          console.log('\n🎉 Real recording test completed successfully!');
          console.log('📱 You can now test playback in the frontend.');
          
          mongoose.disconnect();
        });

        uploadStream.on('error', (error) => {
          console.error('❌ GridFS upload error:', error);
          mongoose.disconnect();
        });

        readStream.pipe(uploadStream);

      } else {
        console.log('❌ FFmpeg failed with code:', code);
        mongoose.disconnect();
      }
    });

    ffmpeg.on('error', (error) => {
      console.error('❌ FFmpeg error:', error);
      mongoose.disconnect();
    });

  } catch (error) {
    console.error('❌ Error in real recording test:', error);
    mongoose.disconnect();
  }
}

testRealRecording(); 