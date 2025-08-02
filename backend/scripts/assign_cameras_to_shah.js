#!/usr/bin/env node

const mongoose = require('mongoose');
const User = require('../models/User');
const Camera = require('../models/Camera');
require('dotenv').config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/anomaly_detection';

async function assignCamerasToShah() {
  try {
    console.log('🚀 Assigning cameras to user "shah"...');
    
    // Connect to MongoDB Atlas
    await mongoose.connect(MONGO_URI);
    console.log('📡 Connected to MongoDB Atlas');

    // Find user "shah"
    const user = await User.findOne({ email: 'alrkn3789@gmail.com' });
    if (!user) {
      console.log('❌ User "shah" not found');
      return;
    }

    console.log(`👤 Found user: ${user.username} (${user.role})`);
    console.log(`📧 Email: ${user.email}`);
    console.log(`🎯 Current assignments: ${user.cameraAssignments.length}`);

    // Get available cameras
    const cameras = await Camera.find({ status: 'active' });
    console.log(`📹 Found ${cameras.length} active cameras:`);
    
    cameras.forEach((cam, index) => {
      console.log(`   ${index + 1}. ${cam.name} (${cam.location}) - Access: ${cam.accessLevel || 'restricted'}`);
    });

    if (cameras.length === 0) {
      console.log('❌ No active cameras found to assign');
      return;
    }

    // For viewer role, assign 2-3 cameras with appropriate access
    const camerasToAssign = cameras.slice(0, 3); // Take first 3 cameras
    
    // Clear existing assignments and add new ones
    user.cameraAssignments = camerasToAssign.map(camera => ({
      camera: camera._id,
      accessLevel: 'view'  // Viewer role gets 'view' access
    }));

    await user.save();

    console.log('\n✅ SUCCESS! Assigned cameras to shah:');
    camerasToAssign.forEach((cam, index) => {
      console.log(`   ${index + 1}. ${cam.name} (${cam.location}) - Access Level: view`);
    });

    console.log(`\n📋 Total assignments: ${user.cameraAssignments.length}`);

    // Verify the assignment worked
    const updatedUser = await User.findById(user._id);
    const assignedCameras = await updatedUser.getAssignedCameras();
    console.log(`\n🔍 Verification: User can now access ${assignedCameras.length} cameras`);
    
    if (assignedCameras.length > 0) {
      console.log('✅ Camera assignment successful! The "Retrieved 0 cameras" issue should be fixed.');
    } else {
      console.log('⚠️  Verification failed - user still cannot access cameras');
    }

  } catch (error) {
    console.error('❌ Error assigning cameras:', error);
  } finally {
    await mongoose.disconnect();
    console.log('📡 Disconnected from MongoDB');
  }
}

// Run the script
assignCamerasToShah()
  .then(() => {
    console.log('\n🎉 Script completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Script failed:', error);
    process.exit(1);
  }); 