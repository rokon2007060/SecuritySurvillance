#!/usr/bin/env node

const mongoose = require('mongoose');
const User = require('../models/User');
const Camera = require('../models/Camera');
require('dotenv').config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/anomaly_detection';

class CameraAssignmentFixer {
  constructor() {
    this.users = [];
    this.cameras = [];
    this.orphanedAssignments = [];
  }

  async connect() {
    try {
      await mongoose.connect(MONGO_URI);
      console.log('📡 Connected to MongoDB');
    } catch (error) {
      console.error('❌ Failed to connect to MongoDB:', error);
      throw error;
    }
  }

  async disconnect() {
    await mongoose.disconnect();
    console.log('📡 Disconnected from MongoDB');
  }

  async diagnose() {
    console.log('\n🔍 DIAGNOSING CAMERA ASSIGNMENTS\n');
    console.log('='.repeat(60));

    // Get all users with camera assignments
    this.users = await User.find({ 'cameraAssignments.0': { $exists: true } });
    this.cameras = await Camera.find({});

    console.log(`👥 Found ${this.users.length} users with camera assignments`);
    console.log(`📹 Found ${this.cameras.length} cameras in database`);

    const cameraIds = this.cameras.map(c => c._id.toString());
    let totalAssignments = 0;
    let validAssignments = 0;
    let orphanedCount = 0;

    console.log('\n🔍 Checking each user\'s assignments...\n');

    for (const user of this.users) {
      console.log(`\n👤 User: ${user.username} (${user.role})`);
      console.log(`   Email: ${user.email}`);
      console.log(`   User ID: ${user._id}`);
      console.log(`   Assignments: ${user.cameraAssignments.length}`);

      for (const assignment of user.cameraAssignments) {
        totalAssignments++;
        const cameraId = assignment.camera.toString();
        
        if (cameraIds.includes(cameraId)) {
          validAssignments++;
          const camera = this.cameras.find(c => c._id.toString() === cameraId);
          console.log(`   ✅ Valid: ${camera.name} (${camera.location}) - Status: ${camera.status}`);
        } else {
          orphanedCount++;
          console.log(`   ❌ ORPHANED: ${cameraId} - Camera not found in database`);
          this.orphanedAssignments.push({
            userId: user._id,
            username: user.username,
            cameraId: cameraId,
            accessLevel: assignment.accessLevel
          });
        }
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 DIAGNOSIS SUMMARY:');
    console.log(`   Total assignments: ${totalAssignments}`);
    console.log(`   Valid assignments: ${validAssignments}`);
    console.log(`   Orphaned assignments: ${orphanedCount}`);
    
    if (orphanedCount > 0) {
      console.log('\n⚠️  ISSUES FOUND:');
      console.log(`   ${orphanedCount} assignments point to non-existent cameras`);
      console.log('   This causes "Retrieved 0 cameras" in the logs');
    } else {
      console.log('\n✅ All assignments are valid!');
    }
    console.log('='.repeat(60));

    return orphanedCount > 0;
  }

  async fixOrphanedAssignments() {
    if (this.orphanedAssignments.length === 0) {
      console.log('\n✅ No orphaned assignments to fix!');
      return;
    }

    console.log('\n🔧 FIXING ORPHANED ASSIGNMENTS\n');
    console.log('='.repeat(60));

    for (const orphan of this.orphanedAssignments) {
      console.log(`\n🔧 Fixing assignment for user: ${orphan.username}`);
      console.log(`   Removing orphaned camera ID: ${orphan.cameraId}`);

      const user = await User.findById(orphan.userId);
      if (user) {
        // Remove the orphaned assignment
        user.cameraAssignments = user.cameraAssignments.filter(
          ca => ca.camera.toString() !== orphan.cameraId
        );
        await user.save();
        console.log(`   ✅ Removed orphaned assignment`);
      }
    }

    console.log('\n✅ All orphaned assignments have been cleaned up!');
  }

  async createDemoCamerasIfNeeded() {
    if (this.cameras.length === 0) {
      console.log('\n📹 No cameras found. Creating demo cameras...');
      
      const demoCameras = [
        {
          name: 'Main Entrance Camera',
          location: 'Main Entrance',
          description: 'Primary entrance monitoring',
          type: 'webcam',
          status: 'active',
          accessLevel: 'public',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 50 }
        },
        {
          name: 'Library Camera',
          location: 'Library',
          description: 'Library area monitoring',
          type: 'webcam',
          status: 'active',
          accessLevel: 'public',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 50 }
        },
        {
          name: 'Cafeteria Camera',
          location: 'Cafeteria',
          description: 'Dining area monitoring',
          type: 'webcam',
          status: 'active',
          accessLevel: 'public',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 50 }
        }
      ];

      for (const cameraData of demoCameras) {
        const camera = new Camera(cameraData);
        await camera.save();
        this.cameras.push(camera);
        console.log(`   ✅ Created: ${camera.name} (${camera._id})`);
      }

      console.log(`\n✅ Created ${demoCameras.length} demo cameras`);
    }
  }

  async reassignCamerasForOrphanedUsers() {
    if (this.orphanedAssignments.length === 0) {
      return;
    }

    console.log('\n🔄 REASSIGNING CAMERAS TO AFFECTED USERS\n');
    console.log('='.repeat(60));

    // Group orphaned assignments by user
    const userOrphans = {};
    for (const orphan of this.orphanedAssignments) {
      if (!userOrphans[orphan.userId]) {
        userOrphans[orphan.userId] = [];
      }
      userOrphans[orphan.userId].push(orphan);
    }

    for (const userId in userOrphans) {
      const user = await User.findById(userId);
      if (!user) continue;

      console.log(`\n👤 Reassigning cameras for: ${user.username} (${user.role})`);

      // Get appropriate cameras based on role
      let camerasToAssign = [];
      
      switch (user.role) {
        case 'viewer':
          camerasToAssign = this.cameras.filter(c => c.accessLevel === 'public').slice(0, 2);
          break;
        case 'operator':
          camerasToAssign = this.cameras.filter(c => c.accessLevel !== 'private').slice(0, 3);
          break;
        case 'security_officer':
          camerasToAssign = this.cameras.filter(c => c.accessLevel !== 'private');
          break;
        case 'gatekeeper':
          camerasToAssign = this.cameras.filter(c => 
            c.location.toLowerCase().includes('entrance') ||
            c.location.toLowerCase().includes('gate') ||
            c.accessLevel === 'public'
          );
          break;
        default:
          camerasToAssign = this.cameras.filter(c => c.accessLevel === 'public').slice(0, 1);
      }

      if (camerasToAssign.length > 0) {
        // Add new assignments
        for (const camera of camerasToAssign) {
          // Check if already assigned
          const alreadyAssigned = user.cameraAssignments.some(
            ca => ca.camera.toString() === camera._id.toString()
          );
          
          if (!alreadyAssigned) {
            user.cameraAssignments.push({
              camera: camera._id,
              accessLevel: user.role === 'viewer' ? 'view' : 'manage'
            });
            console.log(`   ✅ Assigned: ${camera.name} (${camera.location})`);
          }
        }

        await user.save();
        console.log(`   📋 Total assignments: ${user.cameraAssignments.length}`);
      } else {
        console.log(`   ⚠️  No suitable cameras found for role: ${user.role}`);
      }
    }
  }

  async run() {
    try {
      console.log('🚀 CAMERA ASSIGNMENT DIAGNOSTIC & REPAIR TOOL\n');
      
      await this.connect();
      
      // Step 1: Diagnose issues
      const hasIssues = await this.diagnose();
      
      if (!hasIssues) {
        console.log('\n🎉 No issues found! All camera assignments are valid.');
        return;
      }

      // Step 2: Create demo cameras if none exist
      await this.createDemoCamerasIfNeeded();
      
      // Step 3: Fix orphaned assignments
      await this.fixOrphanedAssignments();
      
      // Step 4: Reassign cameras to affected users
      await this.reassignCamerasForOrphanedUsers();
      
      console.log('\n🎉 REPAIR COMPLETED!');
      console.log('✅ All camera assignment issues have been resolved.');
      console.log('🔄 Try accessing the frontend again - assigned cameras should now appear.');
      
    } catch (error) {
      console.error('\n❌ Error during repair:', error);
      throw error;
    } finally {
      await this.disconnect();
    }
  }
}

// Run the script if called directly
if (require.main === module) {
  const fixer = new CameraAssignmentFixer();
  fixer.run()
    .then(() => {
      console.log('\n✅ Script completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = CameraAssignmentFixer; 