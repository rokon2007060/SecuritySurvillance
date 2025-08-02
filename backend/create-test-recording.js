const mongoose = require('mongoose');
const VideoRecording = require('./models/VideoRecording');
const Camera = require('./models/Camera');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function createTestRecording() {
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

    // Create a test recording entry
    const timestamp = Date.now();
    const testRecording = new VideoRecording({
      cameraId: camera._id,
      recordingId: `test_${camera._id}_${timestamp}`,
      filename: `test_recording_${timestamp}.mp4`,
      fileId: new mongoose.Types.ObjectId(),
      startTime: new Date(Date.now() - 60000), // 1 minute ago
      endTime: new Date(),
      duration: 60, // 60 seconds
      fileSize: 1024 * 1024, // 1MB dummy size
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
    console.log('✅ Created test recording:', {
      id: testRecording._id,
      recordingId: testRecording.recordingId,
      filename: testRecording.filename,
      duration: testRecording.duration,
      status: testRecording.status
    });

    // Create a dummy video file for testing
    const tempDir = path.join(__dirname, 'uploads/temp/recordings');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const dummyVideoPath = path.join(tempDir, testRecording.filename);
    
    // Create a simple test video using FFmpeg (if available)
    const { spawn } = require('child_process');
    const ffmpeg = spawn('ffmpeg', [
      '-f', 'lavfi',
      '-i', 'testsrc=duration=10:size=1280x720:rate=30',
      '-f', 'lavfi',
      '-i', 'sine=frequency=1000:duration=10',
      '-c:v', 'libx264',
      '-c:a', 'aac',
      '-shortest',
      dummyVideoPath
    ]);

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Created test video file:', dummyVideoPath);
        
        // Upload to GridFS
        const { GridFSBucket } = require('mongodb');
        const bucket = new GridFSBucket(mongoose.connection.db, {
          bucketName: 'videoRecordings'
        });

        const uploadStream = bucket.openUploadStream(testRecording.filename, {
          metadata: {
            cameraId: camera._id.toString(),
            recordingId: testRecording._id.toString(),
            startTime: testRecording.startTime,
            endTime: testRecording.endTime,
            duration: testRecording.duration,
            originalName: testRecording.filename
          }
        });

        const readStream = fs.createReadStream(dummyVideoPath);
        
        // Use promise to handle upload completion
        const uploadPromise = new Promise((resolve, reject) => {
          uploadStream.on('finish', (file) => {
            resolve(file);
          });
          
          uploadStream.on('error', (error) => {
            reject(error);
          });
        });

        readStream.pipe(uploadStream);

        // Wait for upload to complete
        uploadPromise.then(async (file) => {
          // Update recording with GridFS file ID
          testRecording.fileId = file._id;
          await testRecording.save();
          
          console.log('✅ Test recording uploaded to GridFS');
          console.log('📼 Test recording ready for playback!');
          
          // Clean up temp file
          fs.unlinkSync(dummyVideoPath);
          
          mongoose.disconnect();
        }).catch((error) => {
          console.error('❌ Error uploading to GridFS:', error);
          mongoose.disconnect();
        });

      } else {
        console.log('⚠️ FFmpeg not available, creating dummy file');
        
        // Create a dummy file if FFmpeg is not available
        fs.writeFileSync(dummyVideoPath, 'dummy video content');
        console.log('✅ Created dummy video file');
        
        mongoose.disconnect();
      }
    });

    ffmpeg.on('error', (error) => {
      console.log('⚠️ FFmpeg not available, creating dummy file');
      
      // Create a dummy file if FFmpeg is not available
      const dummyVideoPath = path.join(tempDir, testRecording.filename);
      fs.writeFileSync(dummyVideoPath, 'dummy video content');
      console.log('✅ Created dummy video file');
      
      mongoose.disconnect();
    });

  } catch (error) {
    console.error('❌ Error creating test recording:', error);
    mongoose.disconnect();
  }
}

createTestRecording(); 