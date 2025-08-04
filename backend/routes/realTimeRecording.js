const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Camera = require('../models/Camera');
const automatedRecordingService = require('../services/automatedRecordingService');

/**
 * @route   GET /api/real-time-recordings
 * @desc    Get all active recording sessions
 * @access  Private
 */
router.get('/', auth, async (req, res) => {
  try {
    const activeRecordings = automatedRecordingService.getActiveRecordings();

    res.json({
      success: true,
      data: activeRecordings
    });

  } catch (error) {
    console.error('Error fetching active recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching active recordings' 
    });
  }
});

/**
 * @route   GET /api/real-time-recordings/camera/:cameraId/session
 * @desc    Get recording session for a specific camera
 * @access  Private
 */
router.get('/camera/:cameraId/session', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    const session = automatedRecordingService.getRecordingSession(cameraId);

    res.json({
      success: true,
      data: session
    });

  } catch (error) {
    console.error('Error fetching recording session:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching recording session' 
    });
  }
});

/**
 * @route   POST /api/real-time-recordings/camera/:cameraId/start
 * @desc    Start continuous recording for a camera
 * @access  Private
 */
router.post('/camera/:cameraId/start', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { options = {} } = req.body;

    // Verify camera exists and is active
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    if (camera.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Camera is not active'
      });
    }

    // Start recording
    const result = await automatedRecordingService.startRecording(cameraId, options);

    res.json({
      success: true,
      message: 'Recording started successfully',
      data: result
    });

  } catch (error) {
    console.error('Error starting recording:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Error starting recording' 
    });
  }
});

/**
 * @route   POST /api/real-time-recordings/camera/:cameraId/stop
 * @desc    Stop automated recording for a camera
 * @access  Private
 */
router.post('/camera/:cameraId/stop', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Stop recording
    const success = await automatedRecordingService.stopRecording(cameraId);

    if (success.success) {
      res.json({
        success: true,
        message: 'Recording stopped successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'No active recording found for this camera'
      });
    }

  } catch (error) {
    console.error('Error stopping recording:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Error stopping recording' 
    });
  }
});

/**
 * @route   POST /api/real-time-recordings/camera/:cameraId/restart
 * @desc    Restart automated recording for a camera
 * @access  Private
 */
router.post('/camera/:cameraId/restart', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { options = {} } = req.body;

    // Verify camera exists and is active
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    if (camera.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Camera is not active'
      });
    }

    // Stop existing recording
    await automatedRecordingService.stopRecording(cameraId);

    // Start new recording
    const result = await automatedRecordingService.startRecording(cameraId, options);

    res.json({
      success: true,
      message: 'Recording restarted successfully',
      data: result
    });

  } catch (error) {
    console.error('Error restarting recording:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Error restarting recording' 
    });
  }
});

/**
 * @route   POST /api/real-time-recordings/initialize
 * @desc    Initialize automated recordings for all active cameras
 * @access  Private - Admin only
 */
router.post('/initialize', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Initialize recordings
    await automatedRecordingService.initialize();

    res.json({
      success: true,
      message: 'Automated recordings initialized successfully'
    });

  } catch (error) {
    console.error('Error initializing recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Error initializing recordings' 
    });
  }
});

/**
 * @route   POST /api/real-time-recordings/shutdown
 * @desc    Shutdown all active recordings
 * @access  Private - Admin only
 */
router.post('/shutdown', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Shutdown recordings
    automatedRecordingService.shutdown();

    res.json({
      success: true,
      message: 'All recordings shut down successfully'
    });

  } catch (error) {
    console.error('Error shutting down recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Error shutting down recordings' 
    });
  }
});

module.exports = router; 