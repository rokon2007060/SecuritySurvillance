const mongoose = require('mongoose');
const Camera = require('../models/Camera');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/anomaly_detection';

async function fixCameraConfigurations() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGO_URI);
    console.log('📡 Connected to MongoDB');

    // Get all cameras
    const cameras = await Camera.find();
    console.log(`📹 Found ${cameras.length} cameras in database`);

    if (cameras.length === 0) {
      console.log('📝 No cameras found. Creating demo cameras...');
      await createDemoCameras();
      return;
    }

    // Update each camera with proper configuration
    for (const camera of cameras) {
      console.log(`\n🔧 Fixing camera: ${camera.name} (${camera._id})`);
      console.log(`   Current type: ${camera.type}`);
      console.log(`   Current IP: ${camera.ipAddress || 'None'}`);

      // Fix camera configuration based on type
      let needsUpdate = false;

      if (camera.type === 'ipcam' && camera.ipAddress) {
        // For IP cameras with invalid IPs, create a working demo configuration
        if (camera.ipAddress.startsWith('192.168.1.')) {
          console.log(`   ⚠️  IP camera has potentially unreachable IP: ${camera.ipAddress}`);
          console.log(`   🔄 Converting to demo webcam configuration`);
          
          camera.type = 'webcam';
          camera.ipAddress = '';
          camera.streamConfig = {
            protocol: 'ws',
            format: 'h264',
            resolution: { width: 1280, height: 720 },
            fps: 30
          };
          needsUpdate = true;
        }
      } else if (camera.type === 'rtsp') {
        // For RTSP cameras without proper URL, fix configuration
        if (!camera.streamConfig?.url) {
          console.log(`   ⚠️  RTSP camera missing stream URL`);
          console.log(`   🔄 Converting to demo webcam configuration`);
          
          camera.type = 'webcam';
          camera.streamConfig = {
            protocol: 'ws',
            format: 'h264',
            resolution: { width: 1280, height: 720 },
            fps: 30
          };
          needsUpdate = true;
        }
      } else if (camera.type === 'webcam') {
        // Ensure webcam has proper configuration
        if (!camera.streamConfig || Object.keys(camera.streamConfig).length === 0) {
          console.log(`   🔄 Adding proper webcam configuration`);
          camera.streamConfig = {
            protocol: 'ws',
            format: 'h264',
            resolution: { width: 1280, height: 720 },
            fps: 30
          };
          needsUpdate = true;
        }
      }

      // Ensure camera has proper settings
      if (!camera.recordingSettings) {
        camera.recordingSettings = {
          enabled: true,
          retentionDays: 30,
          motionOnly: false
        };
        needsUpdate = true;
      }

      if (!camera.motionDetection) {
        camera.motionDetection = {
          enabled: true,
          sensitivity: 50
        };
        needsUpdate = true;
      }

      // Update status and last active
      camera.status = 'active';
      camera.lastActive = new Date();
      needsUpdate = true;

      if (needsUpdate) {
        await camera.save();
        console.log(`   ✅ Camera configuration updated`);
      } else {
        console.log(`   ✅ Camera configuration is already correct`);
      }

      console.log(`   📝 Final config:`);
      console.log(`      Type: ${camera.type}`);
      console.log(`      IP: ${camera.ipAddress || 'N/A'}`);
      console.log(`      Stream URL: ${camera.getStreamUrl()}`);
    }

    console.log('\n✅ Camera configuration fix completed!');

  } catch (error) {
    console.error('❌ Error fixing camera configurations:', error);
  } finally {
    await mongoose.disconnect();
    console.log('📡 Disconnected from MongoDB');
  }
}

async function createDemoCameras() {
  const demoCameras = [
    {
      name: 'Main Entrance Camera',
      location: 'Main Entrance',
      description: 'Primary entrance monitoring',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'ws',
        format: 'h264',
        resolution: { width: 1280, height: 720 },
        fps: 30
      },
      status: 'active',
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      lastActive: new Date()
    },
    {
      name: 'Cafeteria Camera',
      location: 'Cafeteria',
      description: 'Dining area monitoring',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'ws',
        format: 'h264',
        resolution: { width: 1280, height: 720 },
        fps: 30
      },
      status: 'active',
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      lastActive: new Date()
    },
    {
      name: 'Library Camera',
      location: 'Library',
      description: 'Library area monitoring',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'ws',
        format: 'h264',
        resolution: { width: 1280, height: 720 },
        fps: 30
      },
      status: 'active',
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      lastActive: new Date()
    },
    {
      name: 'Main Gate Camera',
      location: 'Main Gate',
      description: 'External gate monitoring',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'ws',
        format: 'h264',
        resolution: { width: 1280, height: 720 },
        fps: 30
      },
      status: 'active',
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      lastActive: new Date()
    },
    {
      name: 'Parking Lot Camera',
      location: 'Parking Lot',
      description: 'Parking area monitoring',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'ws',
        format: 'h264',
        resolution: { width: 1280, height: 720 },
        fps: 30
      },
      status: 'active',
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      lastActive: new Date()
    }
  ];

  for (const cameraData of demoCameras) {
    try {
      const camera = new Camera(cameraData);
      await camera.save();
      console.log(`✅ Created demo camera: ${camera.name} (${camera._id})`);
    } catch (error) {
      console.error(`❌ Error creating camera ${cameraData.name}:`, error);
    }
  }

  console.log(`\n✅ Created ${demoCameras.length} demo cameras`);
}

// Run the script if called directly
if (require.main === module) {
  fixCameraConfigurations();
}

module.exports = { fixCameraConfigurations, createDemoCameras }; 