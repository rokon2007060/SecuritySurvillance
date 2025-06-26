#!/usr/bin/env node
/**
 * Setup script for Security Surveillance System
 * Creates test users and cameras for comprehensive testing
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Camera = require('./models/Camera');
require('dotenv').config();

// Test users configuration
const testUsers = [
  {
    username: 'admin',
    email: 'admin@test.com',
    password: 'admin123',
    role: 'admin',
    firstName: 'System',
    lastName: 'Administrator',
    phone: '+1234567890',
    emailVerified: true,
    status: 'active'
  },
  {
    username: 'security',
    email: 'security@test.com',
    password: 'security123',
    role: 'security_officer',
    firstName: 'Security',
    lastName: 'Officer',
    phone: '+1234567891',
    emailVerified: true,
    status: 'active'
  },
  {
    username: 'operator',
    email: 'operator@test.com',
    password: 'operator123',
    role: 'operator',
    firstName: 'Control Room',
    lastName: 'Operator',
    phone: '+1234567892',
    emailVerified: true,
    status: 'active'
  },
  {
    username: 'viewer',
    email: 'viewer@test.com',
    password: 'viewer123',
    role: 'viewer',
    firstName: 'System',
    lastName: 'Viewer',
    phone: '+1234567893',
    emailVerified: true,
    status: 'active'
  },
  {
    username: 'gatekeeper',
    email: 'gatekeeper@test.com',
    password: 'gatekeeper123',
    role: 'gatekeeper',
    firstName: 'Gate',
    lastName: 'Keeper',
    phone: '+1234567894',
    emailVerified: true,
    status: 'active'
  }
];

// Test cameras configuration
const testCameras = [
  {
    name: 'Main Entrance Camera',
    location: 'Main Entrance',
    description: 'Primary entrance monitoring camera',
    type: 'webcam',
    ipAddress: '',
    streamConfig: {
      protocol: 'http',
      username: '',
      password: '',
      port: '',
      path: '',
      format: 'mjpeg'
    },
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 50
    },
    status: 'active'
  },
  {
    name: 'Library Camera 1',
    location: 'Library',
    description: 'Library area monitoring',
    type: 'ipcam',
    ipAddress: '192.168.1.100',
    streamConfig: {
      protocol: 'rtsp',
      username: 'admin',
      password: 'password',
      port: '554',
      path: '/stream',
      format: 'h264'
    },
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: true
    },
    motionDetection: {
      enabled: true,
      sensitivity: 60
    },
    status: 'active'
  },
  {
    name: 'Cafeteria Camera',
    location: 'Cafeteria',
    description: 'Cafeteria area monitoring',
    type: 'webcam',
    ipAddress: '',
    streamConfig: {},
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 55
    },
    status: 'active'
  },
  {
    name: 'Parking Lot Camera',
    location: 'Parking Lot',
    description: 'Parking area monitoring',
    type: 'rtsp',
    ipAddress: '192.168.1.101',
    streamConfig: {
      protocol: 'rtsp',
      username: 'user',
      password: 'pass123',
      port: '554',
      path: '/live',
      format: 'h264'
    },
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 45
    },
    status: 'active'
  },
  {
    name: 'Gate Camera',
    location: 'Main Gate',
    description: 'Main gate access control',
    type: 'ptz_camera',
    ipAddress: '192.168.1.102',
    streamConfig: {
      protocol: 'rtsp',
      username: 'gate',
      password: 'gatepass',
      port: '554',
      path: '/ptz',
      format: 'h264'
    },
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 70
    },
    ptz: {
      enabled: true,
      capabilities: {
        pan: true,
        tilt: true,
        zoom: true
      }
    },
    status: 'active'
  }
];

class SystemSetup {
  constructor() {
    this.mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/anomaly-detection';
  }

  async connectDatabase() {
    try {
      await mongoose.connect(this.mongoUri);
      console.log('✅ Connected to MongoDB');
      return true;
    } catch (error) {
      console.error('❌ MongoDB connection failed:', error.message);
      return false;
    }
  }

  async createUsers() {
    console.log('\n🔧 Setting up test users...');
    
    try {
      // Clear existing test users
      await User.deleteMany({ email: { $regex: '@test\.com$' } });
      console.log('   Cleared existing test users');

      // Create new test users
      for (const userData of testUsers) {
        const existingUser = await User.findOne({ 
          $or: [{ email: userData.email }, { username: userData.username }] 
        });
        
        if (existingUser) {
          console.log(`   ⚠️  User ${userData.username} already exists, skipping...`);
          continue;
        }

        const user = new User(userData);
        await user.save();
        console.log(`   ✅ Created user: ${userData.username} (${userData.role})`);
      }

      console.log('✅ User setup completed');
      return true;
    } catch (error) {
      console.error('❌ Error creating users:', error.message);
      return false;
    }
  }

  async createCameras() {
    console.log('\n📹 Setting up test cameras...');
    
    try {
      // Clear existing test cameras
      await Camera.deleteMany({});
      console.log('   Cleared existing cameras');

      // Create new test cameras
      for (const cameraData of testCameras) {
        const camera = new Camera(cameraData);
        await camera.save();
        console.log(`   ✅ Created camera: ${cameraData.name} (${cameraData.location})`);
      }

      console.log('✅ Camera setup completed');
      return true;
    } catch (error) {
      console.error('❌ Error creating cameras:', error.message);
      return false;
    }
  }

  async assignCameras() {
    console.log('\n🔗 Setting up camera assignments...');
    
    try {
      // Get all users and cameras
      const users = await User.find({ email: { $regex: '@test\.com$' } });
      const cameras = await Camera.find({});

      // Assign cameras to users based on roles
      for (const user of users) {
        let assignedCameras = [];

        switch (user.role) {
          case 'admin':
            // Admin gets access to all cameras
            assignedCameras = cameras.map(camera => ({
              camera: camera._id,
              accessLevel: 'admin'
            }));
            break;

          case 'security_officer':
            // Security officer gets manage access to most cameras
            assignedCameras = cameras.slice(0, 4).map(camera => ({
              camera: camera._id,
              accessLevel: 'manage'
            }));
            break;

          case 'operator':
            // Operator gets view access to entrance and common areas
            assignedCameras = cameras.filter(c => 
              c.location.includes('Entrance') || 
              c.location.includes('Library') || 
              c.location.includes('Cafeteria')
            ).map(camera => ({
              camera: camera._id,
              accessLevel: 'view'
            }));
            break;

          case 'gatekeeper':
            // Gatekeeper gets manage access to gate cameras
            assignedCameras = cameras.filter(c => 
              c.location.includes('Gate') || 
              c.location.includes('Entrance')
            ).map(camera => ({
              camera: camera._id,
              accessLevel: 'manage'
            }));
            break;

          case 'viewer':
            // Viewer gets limited access to common areas
            assignedCameras = cameras.filter(c => 
              c.location.includes('Library') || 
              c.location.includes('Cafeteria')
            ).map(camera => ({
              camera: camera._id,
              accessLevel: 'view'
            }));
            break;
        }

        user.cameraAssignments = assignedCameras;
        await user.save();
        console.log(`   ✅ Assigned ${assignedCameras.length} cameras to ${user.username}`);
      }

      console.log('✅ Camera assignment completed');
      return true;
    } catch (error) {
      console.error('❌ Error assigning cameras:', error.message);
      return false;
    }
  }

  async testAuthentication() {
    console.log('\n🔐 Testing authentication...');
    
    try {
      const adminUser = await User.findOne({ email: 'admin@test.com' });
      if (!adminUser) {
        console.log('   ❌ Admin user not found');
        return false;
      }

      const isValidPassword = await adminUser.comparePassword('admin123');
      if (isValidPassword) {
        console.log('   ✅ Admin authentication working');
        return true;
      } else {
        console.log('   ❌ Admin password verification failed');
        return false;
      }
    } catch (error) {
      console.error('❌ Authentication test failed:', error.message);
      return false;
    }
  }

  async generateReport() {
    console.log('\n📊 SYSTEM SETUP REPORT');
    console.log('=' * 50);

    try {
      const userCount = await User.countDocuments({ email: { $regex: '@test\.com$' } });
      const cameraCount = await Camera.countDocuments({});
      
      console.log(`👥 Users created: ${userCount}`);
      console.log(`📹 Cameras created: ${cameraCount}`);

      // List users and their camera assignments
      const users = await User.find({ email: { $regex: '@test\.com$' } })
        .populate('cameraAssignments.camera', 'name location');

      console.log('\n👥 USER DETAILS:');
      for (const user of users) {
        console.log(`   • ${user.username} (${user.role}): ${user.cameraAssignments.length} cameras`);
      }

      // List cameras by location
      const cameras = await Camera.find({});
      const locationGroups = {};
      cameras.forEach(camera => {
        if (!locationGroups[camera.location]) {
          locationGroups[camera.location] = [];
        }
        locationGroups[camera.location].push(camera.name);
      });

      console.log('\n📹 CAMERAS BY LOCATION:');
      for (const [location, cameraNames] of Object.entries(locationGroups)) {
        console.log(`   • ${location}: ${cameraNames.join(', ')}`);
      }

      console.log('\n🔑 TEST CREDENTIALS:');
      console.log('   • Admin: admin@test.com / admin123');
      console.log('   • Security: security@test.com / security123');
      console.log('   • Operator: operator@test.com / operator123');
      console.log('   • Viewer: viewer@test.com / viewer123');
      console.log('   • Gatekeeper: gatekeeper@test.com / gatekeeper123');

      return true;
    } catch (error) {
      console.error('❌ Error generating report:', error.message);
      return false;
    }
  }

  async run() {
    console.log('🚀 Security Surveillance System Setup');
    console.log('====================================');

    const connected = await this.connectDatabase();
    if (!connected) {
      process.exit(1);
    }

    const usersCreated = await this.createUsers();
    const camerasCreated = await this.createCameras();
    const camerasAssigned = await this.assignCameras();
    const authTested = await this.testAuthentication();

    await this.generateReport();

    if (usersCreated && camerasCreated && camerasAssigned && authTested) {
      console.log('\n🎉 SETUP COMPLETED SUCCESSFULLY!');
      console.log('   You can now test the surveillance system with the credentials above.');
    } else {
      console.log('\n⚠️  SETUP COMPLETED WITH ISSUES');
      console.log('   Some components may not work correctly. Check the error messages above.');
    }

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
  }
}

// Run setup if called directly
if (require.main === module) {
  const setup = new SystemSetup();
  setup.run().catch(error => {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  });
}

module.exports = SystemSetup; 