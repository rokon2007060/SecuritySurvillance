const express = require('express');
const router = express.Router();
const VideoRecordingController = require('../controllers/videoRecordingController');
const recordingSchedulerService = require('../services/recordingSchedulerService');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');
const { cameraAccess } = require('../middleware/roleAuth');

// @route   GET api/recordings/camera/:cameraId
// @desc    Get recordings for a specific camera
// @access  Private - with camera access check
router.get('/camera/:cameraId', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { startTime, endTime } = req.query;
    
    const recordings = await VideoRecordingController.getRecordings(cameraId, startTime, endTime);
    
    res.json({
      success: true,
      data: recordings,
      count: recordings.length
    });
  } catch (error) {
    console.error('Error getting recordings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recordings',
      error: error.message
    });
  }
});

// @route   GET api/recordings/:recordingId
// @desc    Get recording metadata
// @access  Private
router.get('/:recordingId', auth, async (req, res) => {
  try {
    const { recordingId } = req.params;
    
    const metadata = await VideoRecordingController.getRecordingMetadata(recordingId);
    
    res.json({
      success: true,
      data: metadata
    });
  } catch (error) {
    console.error('Error getting recording metadata:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get recording metadata',
      error: error.message
    });
  }
});

// @route   GET api/recordings/:recordingId/stream
// @desc    Stream recording for playback
// @access  Private
router.get('/:recordingId/stream', async (req, res) => {
  try {
    const { recordingId } = req.params;
    const { token } = req.query;
    
    // Handle authentication via query parameter (for video elements)
    if (token) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
      } catch (error) {
        console.error('Token verification failed:', error);
        return res.status(401).json({
          success: false,
          message: 'Invalid token'
        });
      }
    } else {
      // Try to get token from Authorization header
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'No token provided'
        });
      }
      
      try {
        const jwt = require('jsonwebtoken');
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
      } catch (error) {
        console.error('Token verification failed:', error);
        return res.status(401).json({
          success: false,
          message: 'Invalid token'
        });
      }
    }
    
    // Get recording metadata first
    const metadata = await VideoRecordingController.getRecordingMetadata(recordingId);
    
    // Set appropriate headers for video streaming
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Disposition', `inline; filename="${metadata.id}.mp4"`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Authorization');
    
    // Get the video stream
    const videoStream = await VideoRecordingController.getRecordingStream(recordingId);
    
    // Handle range requests for seeking
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : metadata.fileSize - 1;
      const chunksize = (end - start) + 1;
      
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${metadata.fileSize}`);
      res.setHeader('Content-Length', chunksize);
      
      // Stream the requested range
      videoStream.pipe(res);
    } else {
      // Stream the entire file
      res.setHeader('Content-Length', metadata.fileSize);
      videoStream.pipe(res);
    }
    
  } catch (error) {
    console.error('Error streaming recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stream recording',
      error: error.message
    });
  }
});

// @route   POST api/recordings/camera/:cameraId/start
// @desc    Start recording for a camera
// @access  Private - with camera access check
router.post('/camera/:cameraId/start', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    const result = await VideoRecordingController.startRecording(cameraId);
    
    res.json({
      success: result.success,
      message: result.message,
      recordingId: result.recordingId
    });
  } catch (error) {
    console.error('Error starting recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start recording',
      error: error.message
    });
  }
});

// @route   POST api/recordings/camera/:cameraId/stop
// @desc    Stop recording for a camera
// @access  Private - with camera access check
router.post('/camera/:cameraId/stop', [auth, cameraAccess('view')], async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    const result = await VideoRecordingController.stopRecording(cameraId);
    
    res.json({
      success: result.success,
      message: result.message
    });
  } catch (error) {
    console.error('Error stopping recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stop recording',
      error: error.message
    });
  }
});

// @route   GET api/recordings/active
// @desc    Get list of active recordings
// @access  Private (Admin only)
router.get('/active', roleAuth('admin'), async (req, res) => {
  try {
    const activeRecordings = VideoRecordingController.getActiveRecordings();
    
    res.json({
      success: true,
      data: activeRecordings,
      count: activeRecordings.length
    });
  } catch (error) {
    console.error('Error getting active recordings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get active recordings',
      error: error.message
    });
  }
});

// @route   POST api/recordings/stop-all
// @desc    Stop all active recordings
// @access  Private (Admin only)
router.post('/stop-all', roleAuth('admin'), async (req, res) => {
  try {
    const results = await VideoRecordingController.stopAllRecordings();
    
    res.json({
      success: true,
      message: 'All recordings stopped',
      results
    });
  } catch (error) {
    console.error('Error stopping all recordings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stop all recordings',
      error: error.message
    });
  }
});

// @route   POST api/recordings/cleanup
// @desc    Clean up old recordings (keep only 2 hours)
// @access  Private (Admin only)
router.post('/cleanup', roleAuth('admin'), async (req, res) => {
  try {
    const results = await VideoRecordingController.cleanupAllOldRecordings();
    
    res.json({
      success: true,
      message: 'Old recordings cleaned up',
      results
    });
  } catch (error) {
    console.error('Error cleaning up recordings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clean up recordings',
      error: error.message
    });
  }
});

// @route   DELETE api/recordings/:recordingId
// @desc    Delete a recording
// @access  Private (Admin only)
router.delete('/:recordingId', roleAuth('admin'), async (req, res) => {
  try {
    const { recordingId } = req.params;
    
    // This would need to be implemented in the controller
    // For now, just mark as deleted
    const VideoRecording = require('../models/VideoRecording');
    const recording = await VideoRecording.findById(recordingId);
    
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }
    
    recording.isActive = false;
    recording.status = 'deleted';
    await recording.save();
    
    res.json({
      success: true,
      message: 'Recording deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete recording',
      error: error.message
    });
  }
});

// Recording Scheduler Routes

// @route   GET api/recordings/scheduler/status
// @desc    Get recording scheduler status
// @access  Private (Admin only)
router.get('/scheduler/status', roleAuth('admin'), async (req, res) => {
  try {
    const status = recordingSchedulerService.getRecordingStatus();
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Error getting scheduler status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get scheduler status',
      error: error.message
    });
  }
});

// @route   POST api/recordings/scheduler/start
// @desc    Start recording scheduler
// @access  Private (Admin only)
router.post('/scheduler/start', roleAuth('admin'), async (req, res) => {
  try {
    const result = await recordingSchedulerService.initializeRecordingSchedules();
    
    res.json({
      success: true,
      message: 'Recording scheduler started',
      data: result
    });
  } catch (error) {
    console.error('Error starting recording scheduler:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start recording scheduler',
      error: error.message
    });
  }
});

// @route   POST api/recordings/scheduler/stop
// @desc    Stop recording scheduler
// @access  Private (Admin only)
router.post('/scheduler/stop', roleAuth('admin'), async (req, res) => {
  try {
    const results = await recordingSchedulerService.stopAllRecordings();
    
    res.json({
      success: true,
      message: 'Recording scheduler stopped',
      data: { stoppedRecordings: results }
    });
  } catch (error) {
    console.error('Error stopping recording scheduler:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stop recording scheduler',
      error: error.message
    });
  }
});

// @route   POST api/recordings/scheduler/restart
// @desc    Restart recording scheduler
// @access  Private (Admin only)
router.post('/scheduler/restart', roleAuth('admin'), async (req, res) => {
  try {
    await recordingSchedulerService.restart();
    
    res.json({
      success: true,
      message: 'Recording scheduler restarted'
    });
  } catch (error) {
    console.error('Error restarting recording scheduler:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to restart recording scheduler',
      error: error.message
    });
  }
});

// @route   POST api/recordings/scheduler/camera/:cameraId/start
// @desc    Manually start recording for a camera via scheduler
// @access  Private (Admin only)
router.post('/scheduler/camera/:cameraId/start', roleAuth('admin'), async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    await recordingSchedulerService.manualStartRecording(cameraId);
    
    res.json({
      success: true,
      message: `Recording started for camera ${cameraId}`
    });
  } catch (error) {
    console.error('Error manually starting recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start recording',
      error: error.message
    });
  }
});

// @route   POST api/recordings/scheduler/camera/:cameraId/stop
// @desc    Manually stop recording for a camera via scheduler
// @access  Private (Admin only)
router.post('/scheduler/camera/:cameraId/stop', roleAuth('admin'), async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    await recordingSchedulerService.manualStopRecording(cameraId);
    
    res.json({
      success: true,
      message: `Recording stopped for camera ${cameraId}`
    });
  } catch (error) {
    console.error('Error manually stopping recording:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stop recording',
      error: error.message
    });
  }
});

// Test endpoint to check recordings (no auth required for debugging)
router.get('/test/recordings/:cameraId', async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    const recordings = await VideoRecordingController.getRecordings(cameraId);
    
    res.json({
      success: true,
      data: recordings,
      count: recordings.length,
      message: 'Test endpoint - recordings found'
    });
  } catch (error) {
    console.error('Error in test endpoint:', error);
    res.status(500).json({
      success: false,
      message: 'Test endpoint failed',
      error: error.message
    });
  }
});

// Test endpoint for video streaming (no auth required for debugging)
router.get('/test/stream/:recordingId', async (req, res) => {
  try {
    const { recordingId } = req.params;
    
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
      res.setHeader('Access-Control-Max-Age', '86400');
      return res.status(200).end();
    }
    
    // Get recording metadata first
    const metadata = await VideoRecordingController.getRecordingMetadata(recordingId);
    
    // Set appropriate headers for video streaming
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Disposition', `inline; filename="${metadata.id}.mp4"`);
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    
    // Get the video stream
    const videoStream = await VideoRecordingController.getRecordingStream(recordingId);
    
    // Handle range requests for seeking
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : metadata.fileSize - 1;
      const chunksize = (end - start) + 1;
      
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${metadata.fileSize}`);
      res.setHeader('Content-Length', chunksize);
      
      // Stream the requested range
      videoStream.pipe(res);
    } else {
      // Stream the entire file
      res.setHeader('Content-Length', metadata.fileSize);
      videoStream.pipe(res);
    }
    
  } catch (error) {
    console.error('Error in test stream endpoint:', error);
    res.status(500).json({
      success: false,
      message: 'Test stream endpoint failed',
      error: error.message
    });
  }
});

module.exports = router; 