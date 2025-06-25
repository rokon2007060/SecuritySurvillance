const express = require('express');
const router = express.Router();
const cameraController = require('../controllers/cameraController');
const videoStreamController = require('../controllers/videoStreamController');
const WebSocket = require('ws');
const User = require('../models/User');
const auth = require('../middleware/auth');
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
    res.status(500).send('Server error');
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
      return res.status(404).json({ msg: 'User not found' });
    }

    console.log(`User found: ${user.username}, role: ${user.role}`);
    console.log('Camera assignments:', user.cameraAssignments);

    // Get cameras assigned to the user
    const cameras = await user.getAssignedCameras();
    console.log(`Found ${cameras.length} assigned cameras`);
    
    res.json(cameras);
  } catch (error) {
    console.error('Error fetching assigned cameras:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/cameras/:id
// @desc    Get camera by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    // Check if user has access to this camera
    const user = await User.findById(req.user.id).select('-password');
    if (user.role !== 'admin') {
      const assignedCameras = await user.getAssignedCameras();
      const hasAccess = assignedCameras.some(cam => cam._id.toString() === req.params.id);
      
      if (!hasAccess) {
        return res.status(403).json({ msg: 'Not authorized to view this camera' });
      }
    }
    
    res.json(camera);
  } catch (err) {
    console.error('Error fetching camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    res.status(500).send('Server error');
  }
});

// @route   POST api/cameras
// @desc    Create a new camera
// @access  Private (Admin only)
router.post('/', auth, async (req, res) => {
  try {
    // Check if user is admin
    const user = await User.findById(req.user.id).select('-password');
    
    if (user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to add cameras' });
    }
    
    const {
      name,
      location,
      type,
      ipAddress,
      streamConfig,
      status,
      description
    } = req.body;
    
    const newCamera = new Camera({
      name,
      location,
      type: type || 'webcam',
      ipAddress,
      streamConfig,
      status: status || 'inactive',
      description,
      lastActive: new Date()
    });
    
    const camera = await newCamera.save();
    res.json(camera);
  } catch (err) {
    console.error('Error creating camera:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   PUT api/cameras/:id
// @desc    Update a camera
// @access  Private (Admin only)
router.put('/:id', auth, async (req, res) => {
  try {
    // Check if user is admin
    const user = await User.findById(req.user.id).select('-password');
    
    if (user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to update cameras' });
    }
    
    const {
      name,
      location,
      type,
      ipAddress,
      streamConfig,
      status,
      description
    } = req.body;
    
    // Build camera object
    const cameraFields = {};
    if (name) cameraFields.name = name;
    if (location) cameraFields.location = location;
    if (type) cameraFields.type = type;
    if (ipAddress) cameraFields.ipAddress = ipAddress;
    if (streamConfig) cameraFields.streamConfig = streamConfig;
    if (status) cameraFields.status = status;
    if (description) cameraFields.description = description;
    
    let camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    camera = await Camera.findByIdAndUpdate(
      req.params.id,
      { $set: cameraFields },
      { new: true }
    );
    
    res.json(camera);
  } catch (err) {
    console.error('Error updating camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    res.status(500).send('Server error');
  }
});

// @route   DELETE api/cameras/:id
// @desc    Delete a camera
// @access  Private (Admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    // Check if user is admin
    const user = await User.findById(req.user.id).select('-password');
    
    if (user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to delete cameras' });
    }
    
    const camera = await Camera.findById(req.params.id);
    
    if (!camera) {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    await camera.remove();
    
    res.json({ msg: 'Camera removed' });
  } catch (err) {
    console.error('Error deleting camera:', err.message);
    
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Camera not found' });
    }
    
    res.status(500).send('Server error');
  }
});

// Get camera stream
router.ws('/:cameraId/stream', videoStreamController.handleStream);

// Get active streams
router.get('/active-streams', (req, res) => {
  const activeStreams = videoStreamController.getActiveStreams();
  res.json({ activeStreams });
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