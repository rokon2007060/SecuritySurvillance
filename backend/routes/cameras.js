const express = require('express');
const router = express.Router();
const cameraController = require('../controllers/cameraController');
const videoStreamController = require('../controllers/videoStreamController');
const WebSocket = require('ws');
const User = require('../models/User');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');
const { cameraAccess } = require('../middleware/roleAuth');
const Camera = require('../models/Camera');

// @route   GET api/cameras
// @desc    Get all cameras (admin or all assigned cameras for user)
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    
    // Admins see all cameras
    if (user.role === 'admin') {
      const cameras = await Camera.find().sort({ location: 1 });
      return res.json(cameras);
    }
    
    // Non-admins see their assigned cameras
    const assignedCameras = await user.getAssignedCameras();
    res.json(assignedCameras);
  } catch (err) {
    console.error('Error fetching cameras:', err.message);
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

// @route   GET api/cameras/assigned
// @desc    Get all cameras assigned to the current user
// @access  Private
router.get('/assigned', auth, async (req, res) => {
  try {
    console.log(`Fetching assigned cameras for user ${req.user.id}`);
    
    const user = await User.findById(req.user.id);
    if (!user) {
      console.log('User not found');
      return res.status(404).json({ 
        success: false,
        msg: 'User not found' 
      });
    }

    console.log(`User found: ${user.username}, role: ${user.role}`);
    console.log('Camera assignments:', user.cameraAssignments);

    // Get cameras assigned to the user
    const cameras = await user.getAssignedCameras();
    console.log(`Found ${cameras.length} assigned cameras`);
    
    res.json(cameras);
  } catch (error) {
    console.error('Error fetching assigned cameras:', error);
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: error.message 
    });
  }
});

// @route   GET api/cameras/:id
// @desc    Get camera by ID
// @access  Private - with camera access check
router.get('/:id', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    res.json({
      success: true,
      data: camera
    });
  } catch (err) {
    console.error('Error fetching camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

// @route   POST api/cameras
// @desc    Create a new camera
// @access  Private (Admin only)
router.post('/', roleAuth('admin'), async (req, res) => {
  try {
    const {
      name,
      location,
      type,
      ipAddress,
      streamConfig,
      status,
      description,
      recordingSettings,
      motionDetection,
      ptz,
      analytics,
      resolution,
      accessLevel
    } = req.body;
    
    // Validate required fields
    if (!name || !location) {
      return res.status(400).json({
        success: false,
        msg: 'Name and location are required'
      });
    }
    
    const newCamera = new Camera({
      name,
      location,
      type: type || 'webcam',
      ipAddress,
      streamConfig: streamConfig || {},
      status: status || 'active',
      description,
      recordingSettings: recordingSettings || {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: motionDetection || {
        enabled: true,
        sensitivity: 50
      },
      ptz: ptz || { enabled: false },
      analytics: analytics || { enabled: true },
      resolution: resolution || {},
      accessLevel: accessLevel || 'restricted',
      lastActive: new Date()
    });
    
    const camera = await newCamera.save();
    
    res.status(201).json({
      success: true,
      data: camera,
      msg: 'Camera created successfully'
    });
  } catch (err) {
    console.error('Error creating camera:', err.message);
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

// @route   PUT api/cameras/:id
// @desc    Update a camera
// @access  Private (Admin only)
router.put('/:id', roleAuth('admin'), async (req, res) => {
  try {
    const {
      name,
      location,
      type,
      ipAddress,
      streamConfig,
      status,
      description,
      recordingSettings,
      motionDetection,
      ptz,
      analytics,
      resolution,
      accessLevel
    } = req.body;
    
    // Build camera object
    const cameraFields = {};
    if (name) cameraFields.name = name;
    if (location) cameraFields.location = location;
    if (type) cameraFields.type = type;
    if (ipAddress !== undefined) cameraFields.ipAddress = ipAddress;
    if (streamConfig) cameraFields.streamConfig = streamConfig;
    if (status) cameraFields.status = status;
    if (description !== undefined) cameraFields.description = description;
    if (recordingSettings) cameraFields.recordingSettings = recordingSettings;
    if (motionDetection) cameraFields.motionDetection = motionDetection;
    if (ptz) cameraFields.ptz = ptz;
    if (analytics) cameraFields.analytics = analytics;
    if (resolution) cameraFields.resolution = resolution;
    if (accessLevel) cameraFields.accessLevel = accessLevel;
    
    let camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    camera = await Camera.findByIdAndUpdate(
      req.params.id,
      { $set: cameraFields },
      { new: true }
    );
    
    res.json({
      success: true,
      data: camera,
      msg: 'Camera updated successfully'
    });
  } catch (err) {
    console.error('Error updating camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

// @route   DELETE api/cameras/:id
// @desc    Delete a camera
// @access  Private (Admin only)
router.delete('/:id', roleAuth('admin'), async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    await Camera.findByIdAndRemove(req.params.id);
    
    res.json({
      success: true,
      msg: 'Camera deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ 
        success: false,
        msg: 'Camera not found' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      msg: 'Server error',
      error: err.message 
    });
  }
});

// @route   POST api/cameras/:id/record
// @desc    Start/stop recording on a camera
// @access  Private - requires recording permission
router.post('/:id/record', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const { action } = req.body; // 'start' or 'stop'
    
    // Check if user has recording permission
    const userPermissions = {
      admin: true,
      security_officer: true,
      operator: true,
      gatekeeper: true,
      viewer: false
    };
    
    if (!userPermissions[req.userModel.role]) {
      return res.status(403).json({
        success: false,
        msg: 'You do not have permission to control recording'
      });
    }
    
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({
        success: false,
        msg: 'Camera not found'
      });
    }
    
    // Here you would implement actual recording control
    // For now, just update the camera's recording status
    
    res.json({
      success: true,
      msg: `Recording ${action}ed successfully`,
      data: {
        cameraId: camera._id,
        action,
        timestamp: new Date()
      }
    });
  } catch (err) {
    console.error('Error controlling recording:', err.message);
    res.status(500).json({
      success: false,
      msg: 'Server error',
      error: err.message
    });
  }
});

// @route   POST api/cameras/:id/ptz
// @desc    Control PTZ camera movement
// @access  Private - requires PTZ control permission
router.post('/:id/ptz', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const { action, direction, speed } = req.body;
    
    // Check if user has PTZ control permission
    const userPermissions = {
      admin: true,
      security_officer: true,
      operator: true,
      gatekeeper: true,
      viewer: false
    };
    
    if (!userPermissions[req.userModel.role]) {
      return res.status(403).json({
        success: false,
        msg: 'You do not have permission to control PTZ cameras'
      });
    }
    
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({
        success: false,
        msg: 'Camera not found'
      });
    }
    
    if (!camera.ptz?.enabled) {
      return res.status(400).json({
        success: false,
        msg: 'PTZ control is not enabled for this camera'
      });
    }
    
    // Here you would implement actual PTZ control
    
    res.json({
      success: true,
      msg: `PTZ ${action} command sent successfully`,
      data: {
        cameraId: camera._id,
        action,
        direction,
        speed,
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

// @route   GET api/cameras/:id/stream
// @desc    Get camera stream URL
// @access  Private - with camera access check
router.get('/:id/stream', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({
        success: false,
        msg: 'Camera not found'
      });
    }
    
    // Generate stream URL based on camera configuration
    const streamUrl = camera.getStreamUrl ? camera.getStreamUrl() : `/api/cameras/${camera._id}/stream`;
    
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

// Get camera stream
router.ws('/:cameraId/stream', videoStreamController.handleStream);

// Get active streams
router.get('/active-streams', (req, res) => {
  const activeStreams = videoStreamController.getActiveStreams();
  res.json({ activeStreams });
});

// Test camera configuration endpoint
router.get('/:id/test-config', async (req, res) => {
  try {
    const result = await videoStreamController.testCameraConfiguration(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      cameraId: req.params.id
    });
  }
});

// Test WebSocket setup
router.get('/websocket-test', (req, res) => {
  const status = videoStreamController.validateWebSocketSetup();
  res.json({
    success: true,
    websocketStatus: status,
    instructions: 'To test WebSocket connection, try connecting to: ws://localhost:5000/api/cameras/{cameraId}/stream'
  });
});

// @route   GET api/cameras/test-assignments/:userId
// @desc    Test route to check camera assignments for a specific user (Admin only)
// @access  Private (Admin only)
router.get('/test-assignments/:userId', auth, async (req, res) => {
  try {
    // Check if user is admin
    const requestingUser = await User.findById(req.user.id).select('-password');
    
    if (requestingUser.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to access this route' });
    }
    
    const userId = req.params.userId;
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Get user's camera assignments
    const cameraAssignments = user.cameraAssignments || [];
    
    // Get assigned cameras
    const cameras = await user.getAssignedCameras();
    
    res.json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      cameraAssignments,
      assignedCameras: cameras
    });
  } catch (error) {
    console.error('Error in test-assignments route:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 