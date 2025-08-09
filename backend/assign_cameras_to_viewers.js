#!/usr/bin/env node
/**
 * Assign Cameras to Viewer Users
 * 
 * This script assigns cameras to viewer users who don't have any camera assignments.
 */

const mongoose = require('mongoose');
const User = require('./models/User');
const Camera = require('./models/Camera');
require('dotenv').config();

async function assignCamerasToViewers() {
  try {
    console.log('🚀 Starting camera assignment for viewer users...\n');

    // Connect to database
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/security-surveillance');
    console.log('✅ Connected to MongoDB');

    // Get all viewer users
    const viewerUsers = await User.find({ role: 'viewer' });
    console.log(`📋 Found ${viewerUsers.length} viewer users`);

    // Get all cameras
    const cameras = await Camera.find({ status: { $in: ['active', 'inactive'] } });
    console.log(`📹 Found ${cameras.length} cameras`);

    if (cameras.length === 0) {
      console.log('❌ No cameras found. Please create cameras first.');
      return;
    }

    // Assign cameras to viewer users who don't have any
    let assignedCount = 0;
    for (const user of viewerUsers) {
      if (!user.cameraAssignments || user.cameraAssignments.length === 0) {
        console.log(`👤 Assigning cameras to ${user.username} (${user.email})`);
        
        // Assign 2 cameras to each viewer (Library and Cafeteria if available, otherwise first 2)
        const camerasToAssign = cameras.filter(c => 
          c.location.toLowerCase().includes('library') || 
          c.location.toLowerCase().includes('cafeteria')
        ).slice(0, 2);
        
        // If no library/cafeteria cameras, assign first 2 cameras
        if (camerasToAssign.length === 0) {
          camerasToAssign.push(...cameras.slice(0, 2));
        }

        // Clear existing assignments and add new ones
        user.cameraAssignments = camerasToAssign.map(camera => ({
          camera: camera._id,
          accessLevel: 'view'
        }));

        await user.save();
        console.log(`   ✅ Assigned ${camerasToAssign.length} cameras`);
        assignedCount++;
      } else {
        console.log(`👤 ${user.username} already has ${user.cameraAssignments.length} camera assignments`);
      }
    }

    console.log(`\n✅ Successfully assigned cameras to ${assignedCount} viewer users`);
    
    // Show final report
    console.log('\n📊 FINAL ASSIGNMENT REPORT');
    console.log('============================================================');
    
    for (const user of viewerUsers) {
      console.log(`👤 User: ${user.username} (${user.role})`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Status: ${user.status}`);
      console.log(`   Camera Assignments: ${user.cameraAssignments.length}`);
      
      if (user.cameraAssignments.length > 0) {
        for (let i = 0; i < user.cameraAssignments.length; i++) {
          const assignment = user.cameraAssignments[i];
          const camera = cameras.find(c => c._id.toString() === assignment.camera.toString());
          if (camera) {
            console.log(`     ${i + 1}. ${camera.name} (${camera.location}) - ${assignment.accessLevel} access`);
          }
        }
      }
      console.log('');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
}

// Run the script
assignCamerasToViewers(); 