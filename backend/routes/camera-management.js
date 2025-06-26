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

// All routes in this file require authentication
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
    
    // Check if camera is online based on last active timestamp
    const isOnline = camera.isOnline();
    
    // Calculate uptime percentage (mock data for now)
    const uptime = Math.random() * 10 > 1 ? 98 + (Math.random() * 2) : 85 + (Math.random() * 10);
    
    res.json({
      success: true,
      data: {
        id: camera._id,
        name: camera.name,
        status: camera.status,
        isOnline,
        lastActive: camera.lastActive,
        uptime: uptime.toFixed(2),
        health: isOnline ? 'good' : 'offline',
        issues: isOnline ? [] : ['Connection lost']
      }
    });
  } catch (err) {
    console.error('Error fetching camera health:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Camera not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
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