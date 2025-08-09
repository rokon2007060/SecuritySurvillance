const express = require('express');
const router = express.Router();
const Camera = require('../models/Camera');
const Zone = require('../models/Zone');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');
const mongoose = require('mongoose');
const { check, validationResult } = require('express-validator');
const User = require('../models/User');
const roleCheck = require('../middleware/roleCheck');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Helper function to check if a device is busy
async function checkDeviceBusy(devicePath) {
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

// PUBLIC ENDPOINTS (no authentication required for internal service use)
/**
 * @route   GET /api/camera-management/:id/webcam/browser
 * @desc    Get browser-based webcam stream endpoint
 * @access  Public (for internal recording service)
 */
router.get('/:id/webcam/browser', async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }

    console.log(`🌐 Browser webcam endpoint for camera ${camera.name}`);

    // Return endpoint information for browser webcam access
    res.json({
      success: true,
      cameraId: camera._id,
      cameraName: camera.name,
      streamEndpoint: `/api/camera-management/${camera._id}/webcam/browser/stream`,
      message: 'Browser webcam endpoint ready'
    });

  } catch (error) {
    console.error('❌ Error in browser webcam endpoint:', error);
    res.status(500).json({
      success: false,
      msg: 'Error accessing browser webcam endpoint',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/camera-management/:id/webcam/browser/stream
 * @desc    Get browser-based webcam stream
 * @access  Public (for internal recording service)
 */
router.get('/:id/webcam/browser/stream', async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }

    console.log(`🌐 Browser webcam stream for camera ${camera.name}`);

    // Set headers for video stream
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Browser-Webcam', 'true');
    res.setHeader('X-Camera-Id', camera._id.toString());
    
    // Check if we have active webcam data for this camera
    const cameraId = camera._id.toString();
    const activeWebcamData = global.activeWebcamStreams?.get(cameraId);
    
    if (activeWebcamData && activeWebcamData.lastChunk) {
      console.log(`📹 Streaming real webcam data for camera ${camera.name}`);
      
      // Stream the actual webcam data
      const ffmpeg = require('fluent-ffmpeg');
      
      // Create a temporary file with the webcam data
      const tempFile = `/tmp/webcam_${cameraId}_${Date.now()}.webm`;
      
      // Write the webcam chunk to temp file
      require('fs').writeFileSync(tempFile, activeWebcamData.lastChunk);
      
      const command = ffmpeg()
        .input(tempFile)
        .inputOptions([
          '-f', 'webm',
          '-i', tempFile
        ])
        .videoCodec('libx264')
        .outputOptions([
          '-preset', 'ultrafast',
          '-tune', 'zerolatency',
          '-f', 'mp4',
          '-movflags', 'frag_keyframe+empty_moov',
          '-g', '30',
          '-crf', '23',
          '-avoid_negative_ts', 'make_zero',
          '-fflags', '+genpts',
          '-y'
        ])
        .on('start', (commandLine) => {
          console.log(`🎬 Started real browser webcam stream for camera ${camera.name}: ${commandLine}`);
        })
        .on('error', (err) => {
          console.error(`❌ Real browser webcam stream error for camera ${camera.name}:`, err.message);
          // Clean up temp file
          try { require('fs').unlinkSync(tempFile); } catch (e) {}
          
          // Fallback to test pattern if real stream fails
          if (!res.headersSent) {
            console.log(`🔄 Falling back to test pattern for camera ${camera.name}`);
            createTestPatternStream(camera, res);
          }
        })
        .on('end', () => {
          console.log(`⏹️ Real browser webcam stream ended for camera ${camera.name}`);
          // Clean up temp file
          try { require('fs').unlinkSync(tempFile); } catch (e) {}
        })
        .pipe(res);
        
    } else {
      console.log(`⚠️ No active webcam data for camera ${camera.name}, using test pattern`);
      // Use test pattern as fallback
      createTestPatternStream(camera, res);
    }

  } catch (error) {
    console.error('❌ Error in browser webcam stream:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        msg: 'Error accessing browser webcam stream',
        error: error.message
      });
    }
  }
});

/**
 * Helper function to create test pattern stream
 */
function createTestPatternStream(camera, res) {
  const ffmpeg = require('fluent-ffmpeg');
  
  const command = ffmpeg()
    .input('testsrc=size=1280x720:rate=30:duration=3600')
    .inputOptions(['-f', 'lavfi'])
    .videoCodec('libx264')
    .outputOptions([
      '-preset', 'ultrafast',
      '-tune', 'zerolatency',
      '-f', 'mp4',
      '-movflags', 'frag_keyframe+empty_moov',
      '-g', '30',
      '-crf', '23',
      '-avoid_negative_ts', 'make_zero',
      '-fflags', '+genpts',
      '-y'
    ])
    .on('start', (commandLine) => {
      console.log(`🎬 Started test pattern stream for camera ${camera.name}: ${commandLine}`);
    })
    .on('error', (err) => {
      console.error(`❌ Test pattern stream error for camera ${camera.name}:`, err.message);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          msg: 'Test pattern stream failed',
          error: err.message
        });
      }
    })
    .on('end', () => {
      console.log(`⏹️ Test pattern stream ended for camera ${camera.name}`);
    })
    .on('progress', (progress) => {
      // Log progress for debugging
      if (progress.frames % 300 === 0) { // Log every 300 frames
        console.log(`📹 Test pattern stream progress for ${camera.name}: ${progress.frames} frames`);
      }
    });

  // Stream health monitoring
  let lastFrameTime = Date.now();
  const healthCheckInterval = setInterval(() => {
    const now = Date.now();
    const timeSinceLastFrame = now - lastFrameTime;
    
    if (timeSinceLastFrame > 15000) { // 15 seconds
      console.log(`⚠️ Test pattern stream appears stalled for camera ${camera.name}`);
    }
  }, 10000); // Check every 10 seconds

  // Clean up interval when stream ends
  command.on('end', () => {
    clearInterval(healthCheckInterval);
  });

  // Pipe to response
  command.pipe(res, { end: true });
}

/**
 * @route   POST /api/camera-management/:id/webcam/browser/stream
 * @desc    Receive browser webcam stream from frontend
 * @access  Public (for internal recording service)
 */
router.post('/:id/webcam/browser/stream', async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }

    console.log(`📡 Received browser webcam stream data for camera ${camera.name}`);

    // Initialize global webcam streams storage if not exists
    if (!global.activeWebcamStreams) {
      console.log('🔧 Initializing global activeWebcamStreams storage');
      global.activeWebcamStreams = new Map();
    }

    const cameraId = camera._id.toString();
    console.log(`📊 Current global storage size: ${global.activeWebcamStreams.size}`);
    
    // Handle multipart form data with video chunk
    if (req.headers['content-type']?.includes('multipart/form-data')) {
      // Handle file upload from frontend
      const multer = require('multer');
      const upload = multer({ 
        storage: multer.memoryStorage(),
        limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
      });
      
      upload.single('videoChunk')(req, res, async (err) => {
        if (err) {
          console.error(`❌ Error processing webcam chunk for camera ${camera.name}:`, err);
          return res.status(400).json({
            success: false,
            msg: 'Error processing webcam chunk',
            error: err.message
          });
        }

        if (!req.file) {
          console.error(`❌ No video chunk received for camera ${camera.name}`);
          return res.status(400).json({
            success: false,
            msg: 'No video chunk received'
          });
        }

        // Store the webcam chunk data
        const webcamData = {
          cameraId,
          cameraName: camera.name,
          lastChunk: req.file.buffer,
          lastUpdate: new Date(),
          chunkSize: req.file.size,
          mimeType: req.file.mimetype
        };

        global.activeWebcamStreams.set(cameraId, webcamData);
        
        console.log(`✅ Stored webcam chunk for camera ${camera.name} (${req.file.size} bytes)`);
        console.log(`📊 Global storage size after storing: ${global.activeWebcamStreams.size}`);

        res.json({
          success: true,
          message: 'Webcam stream data received and stored',
          cameraId: camera._id,
          chunkSize: req.file.size,
          timestamp: new Date().toISOString()
        });
      });
      
    } else {
      // Handle raw data (fallback)
      let rawData = Buffer.alloc(0);
      
      req.on('data', (chunk) => {
        rawData = Buffer.concat([rawData, chunk]);
      });
      
      req.on('end', () => {
        if (rawData.length > 0) {
          // Store the raw webcam data
          const webcamData = {
            cameraId,
            cameraName: camera.name,
            lastChunk: rawData,
            lastUpdate: new Date(),
            chunkSize: rawData.length,
            mimeType: 'video/webm'
          };

          global.activeWebcamStreams.set(cameraId, webcamData);
          
          console.log(`✅ Stored raw webcam data for camera ${camera.name} (${rawData.length} bytes)`);
          console.log(`📊 Global storage size after storing: ${global.activeWebcamStreams.size}`);

          res.json({
            success: true,
            message: 'Raw webcam stream data received and stored',
            cameraId: camera._id,
            chunkSize: rawData.length,
            timestamp: new Date().toISOString()
          });
        } else {
          res.status(400).json({
            success: false,
            msg: 'No webcam data received'
          });
        }
      });
    }

  } catch (error) {
    console.error('❌ Error receiving browser webcam stream:', error);
    res.status(500).json({
      success: false,
      msg: 'Error receiving browser webcam stream',
      error: error.message
    });
  }
});

// All other routes in this file require authentication
router.use(auth);

/**
 * @route   GET /api/camera-management
 * @desc    Get all cameras with filtering and sorting
 * @access  Private (Admin only)
 */
router.get('/', roleAuth('admin'), async (req, res) => {
  try {
    const { location, type, status, sortBy = 'name', order = 'asc' } = req.query;
    
    // Build query
    let query = {};
    if (location) query.location = { $regex: location, $options: 'i' };
    if (type) query.type = type;
    if (status) query.status = status;
    
    // Build sort
    let sort = {};
    sort[sortBy] = order === 'desc' ? -1 : 1;
    
    let cameras = await Camera.find(query).sort(sort);
    
    // If no cameras exist, add sample cameras for demo purposes
    if (cameras.length === 0) {
      const sampleCameras = [
        {
          _id: 'sample_cam_1',
          name: 'cam1',
          location: 'entrance',
          type: 'webcam',
          status: 'active',
          description: 'Main entrance camera',
          ipAddress: '',
          streamConfig: {},
          recordingSettings: { enabled: true, retentionDays: 30, motionOnly: false },
          motionDetection: { enabled: true, sensitivity: 50 },
          lastActive: new Date(),
          createdAt: new Date()
        },
        {
          _id: 'sample_cam_2',
          name: 'cam2',
          location: 'entrance',
          type: 'webcam',
          status: 'active',
          description: 'Secondary entrance camera',
          ipAddress: '',
          streamConfig: {},
          recordingSettings: { enabled: true, retentionDays: 30, motionOnly: false },
          motionDetection: { enabled: true, sensitivity: 50 },
          lastActive: new Date(),
          createdAt: new Date()
        }
      ];
      cameras = sampleCameras;
    }
    
    res.json({
      success: true,
      data: cameras,
      total: cameras.length
    });
  } catch (err) {
    console.error('Error fetching cameras:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/camera-management/assigned
 * @desc    Get assigned cameras for current user
 * @access  Private (All authenticated users)
 */
router.get('/assigned', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Get assigned cameras using the User model method
    const cameras = await user.getAssignedCameras();
    
    // Apply filters if provided
    let filteredCameras = cameras;
    
    if (req.query.location) {
      filteredCameras = filteredCameras.filter(camera => 
        camera.location.toLowerCase().includes(req.query.location.toLowerCase())
      );
    }
    
    if (req.query.type) {
      filteredCameras = filteredCameras.filter(camera => 
        camera.type === req.query.type
      );
    }
    
    if (req.query.status) {
      filteredCameras = filteredCameras.filter(camera => 
        camera.status === req.query.status
      );
    }
    
    // Apply sorting
    if (req.query.sortBy) {
      const sortOrder = req.query.order === 'desc' ? -1 : 1;
      filteredCameras.sort((a, b) => {
        if (req.query.sortBy === 'name') {
          return a.name.localeCompare(b.name) * sortOrder;
        } else if (req.query.sortBy === 'location') {
          return a.location.localeCompare(b.location) * sortOrder;
        } else if (req.query.sortBy === 'status') {
          return a.status.localeCompare(b.status) * sortOrder;
        }
        return 0;
      });
    }
    
    res.json({
      success: true,
      data: filteredCameras,
      total: filteredCameras.length,
      userRole: user.role
    });
  } catch (err) {
    console.error('Error fetching assigned cameras:', err.message);
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

/**
 * @route   GET /api/camera-management/:id
 * @desc    Get a single camera by ID
 * @access  Private (Admin, SecurityOfficer)
 */
router.get('/:id', roleAuth(['admin', 'security_officer']), async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id).populate('zones');
    
    if (!camera) {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    
    res.json({
      success: true,
      data: camera
    });
  } catch (err) {
    console.error('Error fetching camera:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   POST /api/camera-management
 * @desc    Create a new camera
 * @access  Private (Admin only)
 */
router.post('/', [
  roleAuth('admin'),
  [
    check('name', 'Name is required').not().isEmpty(),
    check('location', 'Location is required').not().isEmpty(),
    check('type', 'Camera type is required').isIn(['webcam', 'ipcam', 'rtsp']),
  ]
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const {
      name, 
      location, 
      description, 
      type, 
      ipAddress,
      streamConfig,
      recordingSettings,
      motionDetection,
      ptz,
      analytics,
      resolution,
      accessLevel,
      zones
    } = req.body;

    // Create new camera
    const camera = new Camera({
      name,
      location,
      description: description || '',
      type,
      ipAddress: ipAddress || '',
      streamConfig: streamConfig || {},
      recordingSettings: recordingSettings || {},
      motionDetection: motionDetection || { enabled: true, sensitivity: 50 },
      ptz: ptz || { enabled: false },
      analytics: analytics || { enabled: true },
      resolution: resolution || {},
      accessLevel: accessLevel || 'restricted'
    });

    // Save the camera first to get an ID
    await camera.save();
    
    // If zones were provided, associate them with the camera
    if (zones && Array.isArray(zones) && zones.length > 0) {
      camera.zones = zones;
      await camera.save();
    }

    res.status(201).json({
      success: true,
      data: camera,
      message: 'Camera created successfully'
    });
  } catch (err) {
    console.error('Error creating camera:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   PUT /api/camera-management/:id
 * @desc    Update a camera
 * @access  Private (Admin only)
 */
router.put('/:id', roleAuth('admin'), async (req, res) => {
  try {
    const {
      name, 
      location, 
      description, 
      type, 
      ipAddress,
      streamConfig,
      recordingSettings,
      motionDetection,
      ptz,
      analytics,
      resolution,
      accessLevel,
      zones,
      status
    } = req.body;
    
    // Find camera
    let camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    
    // Update fields if provided
    if (name) camera.name = name;
    if (location) camera.location = location;
    if (description !== undefined) camera.description = description;
    if (type) camera.type = type;
    if (ipAddress !== undefined) camera.ipAddress = ipAddress;
    if (streamConfig) camera.streamConfig = { ...camera.streamConfig, ...streamConfig };
    if (recordingSettings) camera.recordingSettings = { ...camera.recordingSettings, ...recordingSettings };
    if (motionDetection) camera.motionDetection = { ...camera.motionDetection, ...motionDetection };
    if (ptz) camera.ptz = { ...camera.ptz, ...ptz };
    if (analytics) camera.analytics = { ...camera.analytics, ...analytics };
    if (resolution) camera.resolution = { ...camera.resolution, ...resolution };
    if (accessLevel) camera.accessLevel = accessLevel;
    if (status && ['active', 'inactive', 'maintenance', 'error'].includes(status)) {
      camera.status = status;
    }
    
    // Update zones if provided
    if (zones && Array.isArray(zones)) {
      camera.zones = zones;
    }
    
    await camera.save();
    
    res.json({
      success: true,
      data: camera,
      message: 'Camera updated successfully'
    });
  } catch (err) {
    console.error('Error updating camera:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   DELETE /api/camera-management/:id
 * @desc    Delete a camera
 * @access  Private (Admin only)
 */
router.delete('/:id', roleAuth('admin'), async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    
    await Camera.findByIdAndDelete(req.params.id);
    
    res.json({ success: true, message: 'Camera deleted successfully' });
  } catch (err) {
    console.error('Error deleting camera:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/camera-management/:id/health
 * @desc    Get camera health status
 * @access  Private (Admin, SecurityOfficer)
 */
router.get('/:id/health', roleAuth(['admin', 'security_officer']), async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    
    // Simulate health check
    const healthStatus = {
      cameraId: camera._id,
      status: camera.status,
      lastActive: camera.lastActive || new Date(),
      uptime: Math.floor(Math.random() * 100) + '%',
      connection: 'stable',
      streamQuality: 'good',
      motionDetection: camera.motionDetection?.enabled ? 'active' : 'inactive',
      recording: camera.recordingSettings?.enabled ? 'active' : 'inactive'
    };
    
    res.json({
      success: true,
      data: healthStatus
    });
  } catch (err) {
    console.error('Error getting camera health:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/camera-management/:id/stream
 * @desc    Get camera stream URL
 * @access  Private - with camera access check
 */
router.get('/:id/stream', [auth, roleAuth(['admin', 'security_officer', 'operator'])], async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({
        success: false,
        msg: 'Camera not found'
      });
    }
    
    // Generate stream URL based on camera configuration
    const streamUrl = camera.getStreamUrl ? camera.getStreamUrl() : `/api/camera-management/${camera._id}/stream`;
    
    res.json({
      success: true,
      data: {
        streamUrl,
        cameraId: camera._id,
        name: camera.name,
        type: camera.type
      }
    });
  } catch (err) {
    console.error('Error getting stream URL:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

/**
 * @route   GET /api/camera-management/:id/webcam
 * @desc    Get webcam stream with authentication and actual device streaming
 * @access  Private
 */
router.get('/:id/webcam', auth, async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }

    // Check if user has access to this camera
    console.log(`Webcam access requested for camera ${req.params.id} by user ${req.user?.id || 'unknown'}`);

    // For webcam type cameras, return actual device stream
    if (camera.type === 'webcam') {
      // Set headers for video stream
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Access-Control-Allow-Origin', '*');
      
      // Find first available non-busy device
      const device = '/dev/video0'; // Only use /dev/video0 as it's the actual video capture device
      let selectedDevice = null;
      
      if (fs.existsSync(device)) {
        try {
          const isBusy = await checkDeviceBusy(device);
          if (!isBusy) {
            selectedDevice = device;
          } else {
            console.log(`⚠️ Device ${device} is busy, will use fallback`);
          }
        } catch (error) {
          console.log(`⚠️ Could not check ${device}: ${error.message}`);
        }
      }
      
      // Use selected device or fallback to test pattern
      const finalDevice = selectedDevice || 'testsrc=size=1280x720:rate=30';
      
      console.log(`🎥 Starting webcam stream for camera ${camera.name} using device: ${finalDevice}`);
      
      const ffmpeg = require('fluent-ffmpeg');
      
      // Try actual device first, fallback to test pattern
      const command = ffmpeg()
        .input(finalDevice)
        .inputOptions([
          '-framerate', '30',
          '-f', 'v4l2'  // Linux video4linux2
        ])
        .videoCodec('libx264')
        .outputOptions([
          '-preset', 'ultrafast',
          '-tune', 'zerolatency',
          '-f', 'mp4',
          '-movflags', 'frag_keyframe+empty_moov',
          '-g', '30', // Keyframe every second
          '-crf', '23' // Constant rate factor for quality
        ])
        .output('pipe:1')
        .on('start', (commandLine) => {
          console.log(`🎬 Started webcam stream for camera ${camera.name}: ${commandLine}`);
        })
        .on('error', (err) => {
          console.error(`❌ Webcam stream error for camera ${camera.name}:`, err.message);
          
          // If device stream fails, try test pattern as fallback
          if (!res.headersSent) {
            console.log(`🔄 Falling back to test pattern for camera ${camera.name}`);
            
            const fallbackCommand = ffmpeg()
              .input('testsrc=size=1280x720:rate=30')
              .inputOptions(['-f', 'lavfi'])
              .videoCodec('libx264')
              .outputOptions([
                '-preset', 'ultrafast',
                '-tune', 'zerolatency',
                '-f', 'mp4',
                '-movflags', 'frag_keyframe+empty_moov',
                '-g', '30',
                '-crf', '23'
              ])
              .output('pipe:1')
              .on('error', (fallbackErr) => {
                console.error(`❌ Fallback stream also failed for camera ${camera.name}:`, fallbackErr.message);
                if (!res.headersSent) {
                  res.status(500).json({
                    success: false,
                    msg: 'Webcam stream failed',
                    error: fallbackErr.message
                  });
                }
              })
              .pipe(res);
          }
        })
        .on('end', () => {
          console.log(`⏹️ Webcam stream ended for camera ${camera.name}`);
        })
        .on('progress', (progress) => {
          // Log progress for debugging
          if (progress.frames % 300 === 0) { // Log every 300 frames
            console.log(`📹 Webcam stream progress for ${camera.name}: ${progress.frames} frames`);
          }
        });

      // NEW: Stream health monitoring
      let lastFrameTime = Date.now();
      const healthCheckInterval = setInterval(() => {
        const timeSinceLastFrame = Date.now() - lastFrameTime;
        if (timeSinceLastFrame > 10000) { // 10 second timeout
          console.warn(`⚠️ Webcam stream frozen for camera ${camera.name}, restarting...`);
          clearInterval(healthCheckInterval);
          command.kill('SIGKILL');
          
          // Restart stream
          setTimeout(() => {
            console.log(`🔄 Restarting webcam stream for camera ${camera.name}`);
            // The error handler will trigger fallback
          }, 1000);
        }
      }, 5000);

      // Update last frame time on progress
      command.on('progress', () => {
        lastFrameTime = Date.now();
      });

      // Cleanup on client disconnect
      req.on('close', () => {
        console.log(`🔌 Client disconnected from webcam stream for camera ${camera.name}`);
        clearInterval(healthCheckInterval);
        command.kill('SIGKILL');
      });

      // Pipe FFmpeg output to response
      command.pipe(res);
      
    } else {
      // For IP cameras, proxy the stream instead of redirecting
      if (camera.ipAddress) {
        console.log(`🌐 Proxying IP camera stream for ${camera.name}: ${camera.ipAddress}`);
        
        // Set headers for proxy
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        
        // Use FFmpeg to proxy the IP camera stream
        const ffmpeg = require('fluent-ffmpeg');
        
        // Determine if this is an HTTP or RTSP stream
        const isHttpStream = camera.ipAddress.startsWith('http://') || camera.ipAddress.startsWith('https://');
        const isRtspStream = camera.ipAddress.startsWith('rtsp://');
        
        const proxyCommand = ffmpeg()
          .input(camera.ipAddress);
        
        // Add appropriate input options based on stream type
        if (isHttpStream) {
          // For HTTP streams (like 192.169.0.102:8080/video)
          proxyCommand.inputOptions([
            '-re',  // Read input at native frame rate
            '-stimeout', '5000000'  // 5 second timeout
          ]);
        } else if (isRtspStream) {
          // For RTSP streams
          proxyCommand.inputOptions([
            '-rtsp_transport', 'tcp',
            '-re',
            '-stimeout', '5000000'
          ]);
        } else {
          // Default options for other protocols
          proxyCommand.inputOptions([
            '-re',
            '-stimeout', '5000000'
          ]);
        }
        
        proxyCommand
          .videoCodec('libx264')
          .outputOptions([
            '-preset', 'ultrafast',
            '-tune', 'zerolatency',
            '-f', 'mp4',
            '-movflags', 'frag_keyframe+empty_moov',
            '-g', '30',
            '-crf', '23'
          ])
          .output('pipe:1')
          .on('start', (commandLine) => {
            console.log(`🎬 Started IP camera proxy for ${camera.name}: ${commandLine}`);
          })
          .on('error', (err) => {
            console.error(`❌ IP camera proxy error for ${camera.name}:`, err.message);
            if (!res.headersSent) {
              res.status(500).json({
                success: false,
                msg: 'IP camera stream failed',
                error: err.message
              });
            }
          })
          .on('end', () => {
            console.log(`⏹️ IP camera proxy ended for ${camera.name}`);
          });

        proxyCommand.pipe(res);
      } else {
        res.status(404).json({
          success: false,
          msg: 'No IP address configured for this camera'
        });
      }
    }
  } catch (err) {
    console.error('Error getting webcam stream:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

/**
 * @route   GET /api/camera-management/:id/webcam/public
 * @desc    Get webcam stream for internal use with service token authentication
 * @access  Public (for internal recording service)
 */
router.get('/:id/webcam/public', async (req, res) => {
  try {
    // Service token authentication for internal use
    const serviceToken = req.headers['service-token'];
    const expectedToken = process.env.SERVICE_TOKEN || 'internal-service-token-2024';
    
    if (serviceToken !== expectedToken) {
      return res.status(401).json({ 
        success: false,
        msg: 'Unauthorized - Invalid service token' 
      });
    }

    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }

    console.log(`🔐 Internal webcam access for camera ${req.params.id}`);

    // For webcam type cameras, return actual device stream
    if (camera.type === 'webcam') {
      // Set headers for video stream
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Access-Control-Allow-Origin', '*');
      
      // Find first available non-busy device
      const device = '/dev/video0'; // Only use /dev/video0 as it's the actual video capture device
      let selectedDevice = null;
      
      if (fs.existsSync(device)) {
        try {
          const isBusy = await checkDeviceBusy(device);
          if (!isBusy) {
            selectedDevice = device;
          } else {
            console.log(`⚠️ Device ${device} is busy, will use fallback`);
          }
        } catch (error) {
          console.log(`⚠️ Could not check ${device}: ${error.message}`);
        }
      }
      
      // Use selected device or fallback to test pattern
      const finalDevice = selectedDevice || 'testsrc=size=1280x720:rate=30';
      
      console.log(`🎥 Starting internal webcam stream for camera ${camera.name} using device: ${finalDevice}`);
      
      const ffmpeg = require('fluent-ffmpeg');
      
      // Try actual device first, fallback to test pattern
      const command = ffmpeg()
        .input(finalDevice)
        .inputOptions([
          '-framerate', '30',
          '-f', 'v4l2'  // Linux video4linux2
        ])
        .videoCodec('libx264')
        .outputOptions([
          '-preset', 'ultrafast',
          '-tune', 'zerolatency',
          '-f', 'mp4',
          '-movflags', 'frag_keyframe+empty_moov',
          '-g', '30', // Keyframe every second
          '-crf', '23' // Constant rate factor for quality
        ])
        .output('pipe:1')
        .on('start', (commandLine) => {
          console.log(`🎬 Started internal webcam stream for camera ${camera.name}: ${commandLine}`);
        })
        .on('error', (err) => {
          console.error(`❌ Internal webcam stream error for camera ${camera.name}:`, err.message);
          
          // If device stream fails, try test pattern as fallback
          if (!res.headersSent) {
            console.log(`🔄 Falling back to test pattern for internal stream of camera ${camera.name}`);
            
            const fallbackCommand = ffmpeg()
              .input('testsrc=size=1280x720:rate=30')
              .inputOptions(['-f', 'lavfi'])
              .videoCodec('libx264')
              .outputOptions([
                '-preset', 'ultrafast',
                '-tune', 'zerolatency',
                '-f', 'mp4',
                '-movflags', 'frag_keyframe+empty_moov',
                '-g', '30',
                '-crf', '23'
              ])
              .output('pipe:1')
              .on('error', (fallbackErr) => {
                console.error(`❌ Internal fallback stream also failed for camera ${camera.name}:`, fallbackErr.message);
                if (!res.headersSent) {
                  res.status(500).json({
                    success: false,
                    msg: 'Internal webcam stream failed',
                    error: fallbackErr.message
                  });
                }
              })
              .pipe(res);
          }
        })
        .on('end', () => {
          console.log(`⏹️ Internal webcam stream ended for camera ${camera.name}`);
        })
        .on('progress', (progress) => {
          // Log progress for debugging
          if (progress.frames % 300 === 0) { // Log every 300 frames
            console.log(`📹 Internal webcam stream progress for ${camera.name}: ${progress.frames} frames`);
          }
        });

      // NEW: Stream health monitoring
      let lastFrameTime = Date.now();
      const healthCheckInterval = setInterval(() => {
        const timeSinceLastFrame = Date.now() - lastFrameTime;
        if (timeSinceLastFrame > 10000) { // 10 second timeout
          console.warn(`⚠️ Internal webcam stream frozen for camera ${camera.name}, restarting...`);
          clearInterval(healthCheckInterval);
          command.kill('SIGKILL');
          
          // Restart stream
          setTimeout(() => {
            console.log(`🔄 Restarting internal webcam stream for camera ${camera.name}`);
            // The error handler will trigger fallback
          }, 1000);
        }
      }, 5000);

      // Update last frame time on progress
      command.on('progress', () => {
        lastFrameTime = Date.now();
      });

      // Cleanup on client disconnect
      req.on('close', () => {
        console.log(`🔌 Client disconnected from internal webcam stream for camera ${camera.name}`);
        clearInterval(healthCheckInterval);
        command.kill('SIGKILL');
      });

      // Pipe FFmpeg output to response
      command.pipe(res);
      
    } else {
      // For IP cameras, proxy the stream
      if (camera.ipAddress) {
        console.log(`🌐 Proxying internal IP camera stream for ${camera.name}: ${camera.ipAddress}`);
        
        // Set headers for proxy
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        
        // Use FFmpeg to proxy the IP camera stream
        const ffmpeg = require('fluent-ffmpeg');
        const proxyCommand = ffmpeg()
          .input(camera.ipAddress)
          .inputOptions([
            '-rtsp_transport', 'tcp',
            '-re',
            '-stimeout', '5000000' // 5 second timeout
          ])
          .videoCodec('libx264')
          .outputOptions([
            '-preset', 'ultrafast',
            '-tune', 'zerolatency',
            '-f', 'mp4',
            '-movflags', 'frag_keyframe+empty_moov',
            '-g', '30',
            '-crf', '23'
          ])
          .output('pipe:1')
          .on('start', (commandLine) => {
            console.log(`🎬 Started internal IP camera proxy for ${camera.name}: ${commandLine}`);
          })
          .on('error', (err) => {
            console.error(`❌ Internal IP camera proxy error for ${camera.name}:`, err.message);
            if (!res.headersSent) {
              res.status(500).json({
                success: false,
                msg: 'Internal IP camera stream failed',
                error: err.message
              });
            }
          })
          .on('end', () => {
            console.log(`⏹️ Internal IP camera proxy ended for ${camera.name}`);
          });

        proxyCommand.pipe(res);
      } else {
        res.status(404).json({
          success: false,
          msg: 'No IP address configured for this camera'
        });
      }
    }
  } catch (err) {
    console.error('Error getting internal webcam stream:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

/**
 * @route   POST /api/camera-management/:id/ptz
 * @desc    Control PTZ camera
 * @access  Private - with camera access check
 */
router.post('/:id/ptz', [auth, roleAuth(['admin', 'security_officer', 'operator'])], async (req, res) => {
  try {
    const { action, value } = req.body;
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({
        success: false,
        msg: 'Camera not found'
      });
    }
    
    // Check if camera supports PTZ
    if (!camera.ptzSettings?.enabled) {
      return res.status(400).json({
        success: false,
        msg: 'PTZ not enabled for this camera'
      });
    }
    
    // Simulate PTZ control
    console.log(`PTZ control for camera ${camera._id}: ${action} = ${value}`);
    
    // In a real implementation, you would send commands to the actual PTZ camera
    // For now, we'll just return a success response
    res.json({
      success: true,
      data: {
        cameraId: camera._id,
        action,
        value,
        timestamp: new Date()
      }
    });
  } catch (err) {
    console.error('Error controlling PTZ:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// Assign camera to user
router.post('/assign', auth, roleCheck('admin'), async (req, res) => {
  try {
    const { userId, cameraId, accessLevel } = req.body;
    
    // Validate input
    if (!userId || !cameraId) {
      return res.status(400).json({ msg: 'User ID and Camera ID are required' });
    }
    
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Check if camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    // Check if assignment already exists
    const existingAssignment = user.cameraAssignments.find(
      ca => ca.camera && ca.camera.toString() === cameraId.toString()
    );
    
    if (existingAssignment) {
      // Update access level if provided
      if (accessLevel) {
        existingAssignment.accessLevel = accessLevel;
      }
    } else {
      // Add new assignment
      user.cameraAssignments.push({
        camera: cameraId,
        accessLevel: accessLevel || 'view'
      });
    }
    
    await user.save();
    
    res.json({ 
      msg: 'Camera assigned successfully',
      assignment: {
        userId: user._id,
        username: user.username,
        cameraId: camera._id,
        cameraName: camera.name,
        accessLevel: accessLevel || 'view'
      }
    });
  } catch (err) {
    console.error('Error assigning camera:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 