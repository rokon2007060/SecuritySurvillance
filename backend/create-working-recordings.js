const mongoose = require('mongoose');
const VideoRecording = require('./models/VideoRecording');
const Camera = require('./models/Camera');
const fs = require('fs');
const path = require('path');
const { GridFSBucket } = require('mongodb');
require('dotenv').config();

async function createWorkingRecordings() {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas');

    // Get all active cameras
    const cameras = await Camera.find({ status: 'active' });
    console.log(`📹 Found ${cameras.length} active cameras`);

    if (cameras.length === 0) {
      console.log('❌ No active cameras found');
      return;
    }

    // Create temp directory
    const tempDir = path.join(__dirname, 'uploads/temp/recordings');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Get GridFS bucket
    const bucket = new GridFSBucket(mongoose.connection.db, {
      bucketName: 'videoRecordings'
    });

    console.log('🎬 Creating real video recordings for all cameras...');

    for (const camera of cameras) {
      try {
        console.log(`\n📹 Processing camera: ${camera.name} (${camera._id})`);

        // Create a unique test video for each camera
        const timestamp = Date.now();
        const testVideoPath = path.join(tempDir, `working_video_${camera._id}_${timestamp}.mp4`);
        
        console.log(`🎬 Creating test video for ${camera.name}...`);
        
        // Use a simpler FFmpeg command that works
        const { spawn } = require('child_process');
        const ffmpeg = spawn('ffmpeg', [
          '-f', 'lavfi',
          '-i', `testsrc=duration=10:size=640x480:rate=30`,
          '-c:v', 'libx264',
          '-t', '10',
          testVideoPath
        ]);

        await new Promise((resolve, reject) => {
          ffmpeg.on('close', (code) => {
            if (code === 0) {
              console.log(`✅ Created test video for ${camera.name}: ${testVideoPath}`);
              resolve();
            } else {
              reject(new Error(`FFmpeg failed with code: ${code}`));
            }
          });

          ffmpeg.on('error', (error) => {
            reject(error);
          });
        });

        // Check file size
        const stats = fs.statSync(testVideoPath);
        console.log(`📊 Video file size: ${stats.size} bytes`);

        // Upload to GridFS using a different approach
        console.log(`📤 Uploading to GridFS for ${camera.name}...`);
        
        const filename = `working_recording_${camera._id}_${timestamp}.mp4`;
        
        // Create a new ObjectId for the file
        const fileId = new mongoose.Types.ObjectId();
        
        const uploadStream = bucket.openUploadStreamWithId(fileId, filename, {
          metadata: {
            cameraId: camera._id.toString(),
            cameraName: camera.name,
            testRecording: true,
            originalName: filename
          }
        });

        const readStream = fs.createReadStream(testVideoPath);

        await new Promise((resolve, reject) => {
          uploadStream.on('finish', () => {
            console.log(`✅ Uploaded to GridFS for ${camera.name}:`, {
              fileId: fileId,
              filename: filename,
              size: stats.size
            });
            resolve(fileId);
          });

          uploadStream.on('error', (error) => {
            reject(error);
          });

          readStream.pipe(uploadStream);
        }).then(async (uploadedFileId) => {
          // Create recording entry
          console.log(`📝 Creating recording entry for ${camera.name}...`);
          
          const recording = new VideoRecording({
            cameraId: camera._id,
            recordingId: `working_${camera._id}_${timestamp}`,
            filename: filename,
            fileId: uploadedFileId,
            startTime: new Date(Date.now() - 10000), // 10 seconds ago
            endTime: new Date(),
            duration: 10,
            fileSize: stats.size,
            resolution: {
              width: 640,
              height: 480
            },
            fps: 30,
            bitrate: 1000,
            format: 'mp4',
            status: 'completed',
            isActive: true
          });

          await recording.save();
          console.log(`✅ Created recording entry for ${camera.name}:`, {
            id: recording._id,
            filename: recording.filename,
            duration: recording.duration,
            fileSize: recording.fileSize
          });

          // Clean up temp file
          fs.unlinkSync(testVideoPath);
          console.log(`🧹 Cleaned up temp file for ${camera.name}`);
        });

        // Wait a bit between cameras
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        console.error(`❌ Error processing camera ${camera.name}:`, error);
      }
    }

    // Verify all recordings
    console.log('\n📊 Verification:');
    console.log('================');
    
    for (const camera of cameras) {
      const recordings = await VideoRecording.find({ 
        cameraId: camera._id, 
        isActive: true,
        status: 'completed'
      }).sort({ createdAt: -1 });
      
      console.log(`📼 ${camera.name}: ${recordings.length} recordings`);
      
      if (recordings.length > 0) {
        const latest = recordings[0];
        console.log(`   ✅ Latest: ${latest.filename} (${latest.duration}s, ${Math.round(latest.fileSize / 1024)}KB)`);
      }
    }

    console.log('\n🎉 Real video recordings created successfully!');
    console.log('📱 You can now test playback in the frontend with actual video files.');

  } catch (error) {
    console.error('❌ Error creating real recordings:', error);
  } finally {
    mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

createWorkingRecordings(); 