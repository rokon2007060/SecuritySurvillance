const mongoose = require('mongoose');
const Camera = require('./models/Camera');
require('dotenv').config();

async function activateCameras() {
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

    console.log('🔧 Activating all cameras...');

    // Activate all cameras
    for (const camera of cameras) {
      try {
        console.log(`🔧 Activating camera: ${camera.name} (${camera._id})`);
        
        camera.status = 'active';
        await camera.save();
        
        console.log(`✅ Activated camera: ${camera.name}`);
      } catch (error) {
        console.error(`❌ Error activating camera ${camera.name}:`, error);
      }
    }

    // Verify activation
    const activeCameras = await Camera.find({ status: 'active' });
    console.log(`\n✅ Successfully activated ${activeCameras.length} cameras`);
    
    for (const camera of activeCameras) {
      console.log(`  📹 ${camera.name} - ${camera.location}`);
    }

    console.log('\n🎬 All cameras are now active and ready for recording!');

  } catch (error) {
    console.error('❌ Error activating cameras:', error);
  } finally {
    mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

activateCameras(); 