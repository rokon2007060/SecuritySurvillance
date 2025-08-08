require('dotenv').config();
const mongoose = require('mongoose');
const Camera = require('./models/Camera');

async function checkCameras() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection');
    console.log('Connected to MongoDB');
    
    // Check if there are any cameras
    const cameras = await Camera.find({});
    console.log(`Found ${cameras.length} cameras in database:`);
    
    cameras.forEach(camera => {
      console.log(`- ID: ${camera._id}`);
      console.log(`  Name: ${camera.name}`);
      console.log(`  Status: ${camera.status}`);
      console.log(`  Type: ${camera.type}`);
      console.log(`  URL: ${camera.url}`);
      console.log('---');
    });
    
    if (cameras.length === 0) {
      console.log('No cameras found. You may need to create a camera first.');
    }
    
  } catch (error) {
    console.error('Error checking cameras:', error);
  } finally {
    await mongoose.connection.close();
  }
}

checkCameras(); 