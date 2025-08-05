const { exec } = require('child_process');
const fs = require('fs');

/**
 * Fix Webcam Issues
 * 
 * Diagnoses and fixes common webcam issues
 */
class WebcamIssueFixer {
  constructor() {
    this.issues = [];
    this.solutions = [];
  }

  async checkWebcamDevices() {
    console.log('\n🔍 Checking webcam devices...');
    
    try {
      // Check if video devices exist
      const devices = fs.readdirSync('/dev').filter(file => file.startsWith('video'));
      
      if (devices.length === 0) {
        this.issues.push('No video devices found');
        this.solutions.push('Install webcam drivers or connect a webcam device');
      } else {
        console.log(`✅ Found ${devices.length} video device(s): ${devices.join(', ')}`);
      }

      // Check if devices are busy
      for (const device of devices) {
        const devicePath = `/dev/${device}`;
        try {
          const isBusy = await this.checkDeviceBusy(devicePath);
          if (isBusy) {
            this.issues.push(`${devicePath} is busy`);
            this.solutions.push(`Close applications using ${devicePath} or use a different device`);
          }
        } catch (error) {
          console.log(`⚠️ Could not check ${devicePath}: ${error.message}`);
        }
      }

    } catch (error) {
      console.error('❌ Error checking webcam devices:', error.message);
    }
  }

  async checkDeviceBusy(devicePath) {
    return new Promise((resolve) => {
      exec(`lsof ${devicePath}`, (error, stdout) => {
        if (error) {
          resolve(false); // Device not busy
        } else {
          const lines = stdout.trim().split('\n');
          // Skip header line
          const processes = lines.slice(1).filter(line => line.trim());
          resolve(processes.length > 0);
        }
      });
    });
  }

  async checkFFmpegInstallation() {
    console.log('\n🔍 Checking FFmpeg installation...');
    
    try {
      const { stdout } = await this.execCommand('ffmpeg -version');
      if (stdout.includes('ffmpeg version')) {
        console.log('✅ FFmpeg is installed');
      } else {
        this.issues.push('FFmpeg not found');
        this.solutions.push('Install FFmpeg: sudo apt install ffmpeg');
      }
    } catch (error) {
      this.issues.push('FFmpeg not installed');
      this.solutions.push('Install FFmpeg: sudo apt install ffmpeg');
    }
  }

  async checkMongoDBConnection() {
    console.log('\n🔍 Checking MongoDB connection...');
    
    try {
      const config = require('../config/config');
      console.log('✅ MongoDB configuration found');
      
      // Test connection
      const mongoose = require('mongoose');
      await mongoose.connect(config.database.uri, config.database.options);
      console.log('✅ MongoDB connection successful');
      await mongoose.disconnect();
    } catch (error) {
      this.issues.push('MongoDB connection failed');
      this.solutions.push('Check MongoDB Atlas connection string and network connectivity');
    }
  }

  async checkPermissions() {
    console.log('\n🔍 Checking webcam permissions...');
    
    try {
      const devices = fs.readdirSync('/dev').filter(file => file.startsWith('video'));
      
      for (const device of devices) {
        const devicePath = `/dev/${device}`;
        const stats = fs.statSync(devicePath);
        
        // Check if user has read/write permissions
        const hasPermissions = (stats.mode & fs.constants.R_OK) && (stats.mode & fs.constants.W_OK);
        
        if (!hasPermissions) {
          this.issues.push(`Insufficient permissions for ${devicePath}`);
          this.solutions.push(`Fix permissions: sudo chmod 666 ${devicePath}`);
        } else {
          console.log(`✅ ${devicePath} has proper permissions`);
        }
      }
    } catch (error) {
      console.error('❌ Error checking permissions:', error.message);
    }
  }

  async generateSolutions() {
    console.log('\n📋 Issues Found:');
    if (this.issues.length === 0) {
      console.log('✅ No issues found!');
    } else {
      this.issues.forEach((issue, index) => {
        console.log(`❌ ${index + 1}. ${issue}`);
      });
    }

    console.log('\n🔧 Solutions:');
    if (this.solutions.length === 0) {
      console.log('✅ No solutions needed!');
    } else {
      this.solutions.forEach((solution, index) => {
        console.log(`💡 ${index + 1}. ${solution}`);
      });
    }

    // Additional recommendations
    console.log('\n🎯 Additional Recommendations:');
    console.log('1. Close Firefox or any browser using the webcam');
    console.log('2. Kill any existing FFmpeg processes: pkill ffmpeg');
    console.log('3. Restart the application after fixing issues');
    console.log('4. Use /dev/video1 if /dev/video0 is busy');
    console.log('5. Check if your webcam is working with: ffplay /dev/video0');
  }

  async execCommand(command) {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        } else {
          resolve({ stdout, stderr });
        }
      });
    });
  }

  async runDiagnostics() {
    console.log('🚀 Starting Webcam Issue Diagnostics...\n');
    
    await this.checkWebcamDevices();
    await this.checkFFmpegInstallation();
    await this.checkMongoDBConnection();
    await this.checkPermissions();
    
    this.generateSolutions();
  }
}

async function main() {
  const fixer = new WebcamIssueFixer();
  await fixer.runDiagnostics();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = WebcamIssueFixer; 