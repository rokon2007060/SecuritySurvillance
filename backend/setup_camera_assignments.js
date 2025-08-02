#!/usr/bin/env node
/**
 * Camera Assignment Setup Script
 * 
 * This script assigns cameras to users based on their roles and creates
 * default camera assignments for the role-based access system.
 */

const mongoose = require('mongoose');
const User = require('./models/User');
const Camera = require('./models/Camera');
require('dotenv').config();

/**
 * Default camera assignments based on roles
 */
const roleBasedAssignments = {
  security_officer: {
    accessLevel: 'manage',
    cameras: ['all_public_areas'] // Will assign all cameras in public areas
  },
  operator: {
    accessLevel: 'view',
    cameras: ['control_room_assigned'] // Will assign specific cameras
  },
  gatekeeper: {
    accessLevel: 'manage',
    cameras: ['gate_cameras'] // Will assign only gate/entrance cameras
  },
  viewer: {
    accessLevel: 'view',
    cameras: ['limited_access'] // Will assign limited cameras
  }
};

class CameraAssignmentSetup {
  constructor() {
    this.users = [];
    this.cameras = [];
  }

  async connectDatabase() {
    try {
      const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/security_surveillance';
      await mongoose.connect(mongoURI);
      console.log('✅ Connected to MongoDB');
    } catch (error) {
      console.error('❌ MongoDB connection error:', error);
      throw error;
    }
  }

  async fetchUsersAndCameras() {
    try {
      this.users = await User.find({ role: { $ne: 'admin' } });
      this.cameras = await Camera.find({ status: { $in: ['active', 'inactive'] } });
      
      console.log(`📋 Found ${this.users.length} non-admin users`);
      console.log(`📹 Found ${this.cameras.length} cameras`);
    } catch (error) {
      console.error('❌ Error fetching users and cameras:', error);
      throw error;
    }
  }

  async assignCamerasToUsers() {
    try {
      console.log('\n🔄 Starting camera assignments...\n');

      for (const user of this.users) {
        console.log(`👤 Processing user: ${user.username} (${user.role})`);
        
        const roleConfig = roleBasedAssignments[user.role];
        if (!roleConfig) {
          console.log(`⚠️  No camera assignment configuration for role: ${user.role}`);
          continue;
        }

        const camerasToAssign = this.getCamerasForRole(user.role);
        
        if (camerasToAssign.length === 0) {
          console.log(`⚠️  No cameras found for role: ${user.role}`);
          continue;
        }

        // Clear existing camera assignments
        user.cameraAssignments = [];

        // Assign cameras based on role
        for (const camera of camerasToAssign) {
          user.cameraAssignments.push({
            camera: camera._id,
            accessLevel: roleConfig.accessLevel
          });
        }

        // Set up responsible areas for security officers and gatekeepers
        if (user.role === 'security_officer') {
          user.responsibleAreas = [
            {
              name: 'General Security Zone',
              description: 'Main security monitoring area',
              cameras: camerasToAssign.map(c => c._id)
            }
          ];
        } else if (user.role === 'gatekeeper') {
          const gateCameras = this.cameras.filter(camera => 
            camera.location.toLowerCase().includes('gate') ||
            camera.location.toLowerCase().includes('entrance') ||
            camera.location.toLowerCase().includes('entry')
          );
          
          user.responsibleAreas = [
            {
              name: 'Gate Control Area',
              description: 'Entrance and gate monitoring',
              cameras: gateCameras.map(c => c._id)
            }
          ];
        }

        await user.save();
        console.log(`✅ Assigned ${user.cameraAssignments.length} cameras to ${user.username}`);
      }

      console.log('\n✅ Camera assignment completed successfully!\n');
    } catch (error) {
      console.error('❌ Error assigning cameras:', error);
      throw error;
    }
  }

  getCamerasForRole(role) {
    switch (role) {
      case 'security_officer':
        // Security officers get access to most cameras except private/admin only
        return this.cameras.filter(camera => 
          camera.accessLevel !== 'private'
        );

      case 'operator':
        // Operators get access to control room and monitoring cameras
        return this.cameras.filter(camera => 
          camera.location.toLowerCase().includes('control') ||
          camera.location.toLowerCase().includes('monitor') ||
          camera.location.toLowerCase().includes('main') ||
          camera.accessLevel === 'public'
        );

      case 'gatekeeper':
        // Gatekeepers get access to entrance and gate cameras
        return this.cameras.filter(camera => 
          camera.location.toLowerCase().includes('gate') ||
          camera.location.toLowerCase().includes('entrance') ||
          camera.location.toLowerCase().includes('entry') ||
          camera.location.toLowerCase().includes('main')
        );

      case 'viewer':
        // Viewers get limited access to public cameras only
        return this.cameras.filter(camera => 
          camera.accessLevel === 'public' ||
          (camera.location.toLowerCase().includes('public') && 
           camera.accessLevel !== 'private')
        ).slice(0, 3); // Limit to 3 cameras for viewers

      default:
        return [];
    }
  }

  async createSampleCamerasIfNeeded() {
    if (this.cameras.length === 0) {
      console.log('📹 No cameras found, creating sample cameras...');
      
      const sampleCameras = [
        {
          name: 'Main Entrance Camera',
          location: 'Main Entrance',
          description: 'Primary entrance monitoring',
          type: 'ipcam',
          accessLevel: 'public',
          status: 'active',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 60 }
        },
        {
          name: 'Security Gate Camera',
          location: 'Security Gate',
          description: 'Gate access control monitoring',
          type: 'ipcam',
          accessLevel: 'restricted',
          status: 'active',
          ptz: { enabled: true, capabilities: { pan: true, tilt: true, zoom: true } },
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 70 }
        },
        {
          name: 'Parking Lot Camera',
          location: 'Parking Lot',
          description: 'Vehicle monitoring',
          type: 'ipcam',
          accessLevel: 'public',
          status: 'active',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 45 }
        },
        {
          name: 'Control Room Camera',
          location: 'Control Room',
          description: 'Internal monitoring',
          type: 'webcam',
          accessLevel: 'restricted',
          status: 'active',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 55 }
        },
        {
          name: 'Emergency Exit Camera',
          location: 'Emergency Exit',
          description: 'Emergency exit monitoring',
          type: 'ipcam',
          accessLevel: 'public',
          status: 'active',
          recordingSettings: { enabled: true, retentionDays: 30 },
          motionDetection: { enabled: true, sensitivity: 65 }
        }
      ];

      for (const cameraData of sampleCameras) {
        const camera = new Camera(cameraData);
        await camera.save();
        this.cameras.push(camera);
      }

      console.log(`✅ Created ${sampleCameras.length} sample cameras`);
    }
  }

  async generateAssignmentReport() {
    console.log('\n📊 CAMERA ASSIGNMENT REPORT\n');
    console.log('='.repeat(60));

    for (const user of this.users) {
      const userData = await User.findById(user._id).populate('cameraAssignments.camera', 'name location');
      
      console.log(`\n👤 User: ${userData.username} (${userData.role})`);
      console.log(`   Email: ${userData.email}`);
      console.log(`   Status: ${userData.status}`);
      console.log(`   Camera Assignments: ${userData.cameraAssignments.length}`);
      
      if (userData.cameraAssignments.length > 0) {
        userData.cameraAssignments.forEach((assignment, index) => {
          const camera = assignment.camera;
          if (camera && camera.name) {
            console.log(`     ${index + 1}. ${camera.name} (${camera.location}) - ${assignment.accessLevel} access`);
          } else {
            console.log(`     ${index + 1}. [Deleted Camera] - ${assignment.accessLevel} access`);
          }
        });
      }

      if (userData.responsibleAreas && userData.responsibleAreas.length > 0) {
        console.log(`   Responsible Areas: ${userData.responsibleAreas.length}`);
        userData.responsibleAreas.forEach((area, index) => {
          console.log(`     ${index + 1}. ${area.name} - ${area.cameras.length} cameras`);
        });
      }
    }

    console.log('\n='.repeat(60));
    console.log(`📈 Total Users Processed: ${this.users.length}`);
    console.log(`📹 Total Cameras Available: ${this.cameras.length}`);
    console.log('='.repeat(60));
  }

  async cleanup() {
    try {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    } catch (error) {
      console.error('❌ Error closing database connection:', error);
    }
  }

  async run() {
    try {
      console.log('🚀 Starting Camera Assignment Setup...\n');

      await this.connectDatabase();
      await this.fetchUsersAndCameras();
      await this.createSampleCamerasIfNeeded();
      await this.assignCamerasToUsers();
      await this.generateAssignmentReport();

      console.log('\n✅ Camera Assignment Setup completed successfully!');
      console.log('📋 Users can now access their assigned cameras based on their roles.');
      
    } catch (error) {
      console.error('\n❌ Camera Assignment Setup failed:', error);
      process.exit(1);
    } finally {
      await this.cleanup();
      process.exit(0);
    }
  }
}

// Run the setup if this file is executed directly
if (require.main === module) {
  const setup = new CameraAssignmentSetup();
  setup.run();
}

module.exports = CameraAssignmentSetup; 