const mongoose = require('mongoose');
const Camera = require('./models/Camera');
require('dotenv').config();

async function checkCameras() {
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

    console.log('\n📊 Camera Details:');
    console.log('==================');

    for (const camera of cameras) {
      console.log(`\n📹 Camera: ${camera.name}`);
      console.log(`   ID: ${camera._id}`);
      console.log(`   Type: ${camera.type}`);
      console.log(`   Status: ${camera.status}`);
      console.log(`   Location: ${camera.location}`);
      console.log(`   IP Address: ${camera.ipAddress || 'N/A'}`);
      
      if (camera.streamConfig) {
        console.log(`   Stream URL: ${camera.streamConfig.url || 'N/A'}`);
        console.log(`   Username: ${camera.streamConfig.username || 'N/A'}`);
        console.log(`   Password: ${camera.streamConfig.password ? '***' : 'N/A'}`);
      }
      
      // Check if camera has a getStreamUrl method
      if (typeof camera.getStreamUrl === 'function') {
        try {
          const streamUrl = camera.getStreamUrl();
          console.log(`   Generated Stream URL: ${streamUrl || 'N/A'}`);
        } catch (error) {
          console.log(`   ❌ Error getting stream URL: ${error.message}`);
        }
      }
      
      console.log(`   Created: ${camera.createdAt}`);
      console.log(`   Updated: ${camera.updatedAt}`);
    }

    console.log('\n🔍 Analysis:');
    console.log('============');
    
    const webcamCount = cameras.filter(c => c.type === 'webcam').length;
    const ipcamCount = cameras.filter(c => c.type === 'ipcam' || c.type === 'ip').length;
    const rtspCount = cameras.filter(c => c.type === 'rtsp').length;
    const activeCount = cameras.filter(c => c.status === 'active').length;
    
    console.log(`📹 Total cameras: ${cameras.length}`);
    console.log(`🎥 Webcam cameras: ${webcamCount}`);
    console.log(`🌐 IP cameras: ${ipcamCount}`);
    console.log(`📺 RTSP cameras: ${rtspCount}`);
    console.log(`✅ Active cameras: ${activeCount}`);
    
    // Check for potential issues
    const camerasWithoutStreamUrl = cameras.filter(c => {
      if (c.type === 'webcam') return false; // Webcams don't need stream URL
      return !c.streamConfig?.url;
    });
    
    if (camerasWithoutStreamUrl.length > 0) {
      console.log(`\n⚠️ Cameras without stream URLs: ${camerasWithoutStreamUrl.length}`);
      camerasWithoutStreamUrl.forEach(c => {
        console.log(`   - ${c.name} (${c.type})`);
      });
    }

  } catch (error) {
    console.error('❌ Error checking cameras:', error);
  } finally {
    mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

checkCameras(); 