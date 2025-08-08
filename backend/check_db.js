require('dotenv').config();
const mongoose = require('mongoose');
const Camera = require('./models/Camera');
const User = require('./models/User');

async function checkDatabase() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection');
    console.log('✅ Connected to MongoDB');
    
    // Check cameras
    const cameras = await Camera.find({});
    console.log(`📹 Found ${cameras.length} cameras:`);
    cameras.forEach(camera => {
      console.log(`  - ID: ${camera._id}`);
      console.log(`    Name: ${camera.name}`);
      console.log(`    Type: ${camera.type}`);
      console.log(`    Status: ${camera.status}`);
      console.log(`    Location: ${camera.location}`);
      console.log('');
    });
    
    // Check users
    const users = await User.find({});
    console.log(`👥 Found ${users.length} users:`);
    users.forEach(user => {
      console.log(`  - ID: ${user._id}`);
      console.log(`    Username: ${user.username}`);
      console.log(`    Role: ${user.role}`);
      console.log(`    Status: ${user.status}`);
      console.log('');
    });
    
    await mongoose.connection.close();
    console.log('✅ Database check completed');
    
  } catch (error) {
    console.error('❌ Error checking database:', error);
  }
}

checkDatabase(); 