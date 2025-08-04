const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const VideoRecording = require('../models/VideoRecording');
const Camera = require('../models/Camera');
const automatedRecordingService = require('../services/automatedRecordingService');
const realTimeRecordingService = require('../services/realTimeRecordingService');
const fs = require('fs');
const path = require('path');

/**
 * @route   GET /api/recordings/playback/:cameraId
 * @desc    Get professional playback info with offline period detection
 * @access  Private
 */
router.get('/playback/:cameraId', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { startTime, endTime } = req.query;

    // Validate camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Parse time parameters
    const start = startTime ? new Date(startTime) : new Date(Date.now() - 3600000); // Default to last hour
    const end = endTime ? new Date(endTime) : new Date();

    // Get professional playback info
    const playbackInfo = await automatedRecordingService.getPlaybackInfo(cameraId, start, end);

    res.json({
      success: true,
      data: {
        camera: {
          id: camera._id,
          name: camera.name,
          type: camera.type,
          location: camera.location
        },
        playbackInfo,
        requestedPeriod: {
          startTime: start,
          endTime: end
        }
      }
    });

  } catch (error) {
    console.error('Error getting playback info:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving playback information'
    });
  }
});

/**
 * @route   GET /api/recordings/stream/:cameraId/:recordingId
 * @desc    Stream video with offline period handling
 * @access  Private
 */
router.get('/stream/:cameraId/:recordingId', auth, async (req, res) => {
  try {
    const { cameraId, recordingId } = req.params;
    const { startTime, endTime } = req.query;

    // Validate camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Get recording
    const recording = await VideoRecording.findById(recordingId);
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }

    // Check if file exists
    if (!fs.existsSync(recording.filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Recording file not found'
      });
    }

    // Get offline periods for this camera
    const offlinePeriods = automatedRecordingService.getOfflinePeriods(cameraId);
    const isCurrentlyOffline = automatedRecordingService.isCameraOffline(cameraId);

    // Check if requested time period overlaps with offline periods
    const requestedStart = startTime ? new Date(startTime) : recording.startTime;
    const requestedEnd = endTime ? new Date(endTime) : recording.endTime;

    const overlappingOfflinePeriods = offlinePeriods.filter(period => {
      return period.startTime < requestedEnd && (!period.endTime || period.endTime > requestedStart);
    });

    // If there are overlapping offline periods, return offline message
    if (overlappingOfflinePeriods.length > 0) {
      return res.status(200).json({
        success: true,
        data: {
          type: 'offline_period',
          message: 'No content available for the requested time period',
          offlinePeriods: overlappingOfflinePeriods,
          requestedPeriod: {
            startTime: requestedStart,
            endTime: requestedEnd
          },
          recording: {
            id: recording._id,
            startTime: recording.startTime,
            endTime: recording.endTime,
            duration: recording.duration
          }
        }
      });
    }

    // Stream the video file
    const stat = fs.statSync(recording.filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(recording.filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(200, head);
      fs.createReadStream(recording.filePath).pipe(res);
    }

  } catch (error) {
    console.error('Error streaming recording:', error);
    res.status(500).json({
      success: false,
      message: 'Error streaming recording'
    });
  }
});

/**
 * @route   GET /api/recordings/offline-periods/:cameraId
 * @desc    Get offline periods for a camera
 * @access  Private
 */
router.get('/offline-periods/:cameraId', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { startTime, endTime } = req.query;

    // Validate camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    const offlinePeriods = automatedRecordingService.getOfflinePeriods(cameraId);
    const isCurrentlyOffline = automatedRecordingService.isCameraOffline(cameraId);

    // Filter periods if time range is specified
    let filteredPeriods = offlinePeriods;
    if (startTime && endTime) {
      const start = new Date(startTime);
      const end = new Date(endTime);
      filteredPeriods = offlinePeriods.filter(period => {
        return period.startTime < end && (!period.endTime || period.endTime > start);
      });
    }

    res.json({
      success: true,
      data: {
        camera: {
          id: camera._id,
          name: camera.name,
          type: camera.type
        },
        offlinePeriods: filteredPeriods,
        isCurrentlyOffline,
        totalPeriods: offlinePeriods.length,
        filteredPeriods: filteredPeriods.length
      }
    });

  } catch (error) {
    console.error('Error getting offline periods:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving offline periods'
    });
  }
});

/**
 * @route   GET /api/recordings
 * @desc    Get all recordings with pagination and filters
 * @access  Private
 */
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      cameraId, 
      startDate, 
      endDate, 
      status = 'available',
      motionDetected,
      anomalyDetected 
    } = req.query;

    // Build query
    const query = { status };
    
    if (cameraId) {
      query.cameraId = cameraId;
    }
    
    if (startDate && endDate) {
      query.startTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }
    
    if (motionDetected !== undefined) {
      query['metadata.motionDetected'] = motionDetected === 'true';
    }
    
    if (anomalyDetected !== undefined) {
      query['metadata.anomalyDetected'] = anomalyDetected === 'true';
    }

    // Execute query with pagination
    const recordings = await VideoRecording.find(query)
      .populate('cameraId', 'name location')
      .sort({ startTime: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    // Get total count
    const total = await VideoRecording.countDocuments(query);

    res.json({
      success: true,
      data: {
        recordings,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });

  } catch (error) {
    console.error('Error fetching recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching recordings' 
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId
 * @desc    Get recordings for a specific camera
 * @access  Private
 */
router.get('/camera/:cameraId', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { 
      page = 1, 
      limit = 10, 
      startDate, 
      endDate,
      status = 'available'
    } = req.query;

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Build query
    const query = { 
      cameraId, 
      status 
    };
    
    if (startDate && endDate) {
      query.startTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    // Get recordings
    const recordings = await VideoRecording.find(query)
      .populate('cameraId', 'name location')
      .sort({ startTime: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    // Get total count
    const total = await VideoRecording.countDocuments(query);

    // Get recording session info
    const session = realTimeRecordingService.getRecordingSession(cameraId);

    res.json({
      success: true,
      data: {
        recordings,
        session,
        pagination: {
          current: page,
          pages: Math.ceil(total / limit),
          total
        }
      }
    });

  } catch (error) {
    console.error('Error fetching camera recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching camera recordings' 
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/playback
 * @desc    Get continuous playback for a camera within a time range
 * @access  Private
 */
router.get('/camera/:cameraId/playback', auth, async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { startTime, endTime } = req.query;

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Parse time parameters
    const start = startTime ? new Date(startTime) : new Date(Date.now() - (2 * 60 * 60 * 1000)); // Default to last 2 hours
    const end = endTime ? new Date(endTime) : new Date();

    // Find recordings in the time range
    const recordings = await VideoRecording.find({
      cameraId,
      startTime: { $lte: end },
      endTime: { $gte: start },
      status: 'available'
    }).sort({ startTime: 1 });

    if (recordings.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No recordings found for the specified time range'
      });
    }

    // Return playback info
    res.json({
      success: true,
      data: {
        cameraId,
        cameraName: camera.name,
        startTime: start,
        endTime: end,
        recordings: recordings.map(recording => ({
          id: recording._id,
          startTime: recording.startTime,
          endTime: recording.endTime,
          duration: recording.duration,
          size: recording.size,
          filePath: recording.filePath,
          format: recording.format
        }))
      }
    });

  } catch (error) {
    console.error('Error getting playback info:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error getting playback info' 
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/stream/:recordingId
 * @desc    Stream a specific recording file with range support
 * @access  Private
 */
router.get('/camera/:cameraId/stream/:recordingId', auth, async (req, res) => {
  try {
    const { cameraId, recordingId } = req.params;

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Get recording
    const recording = await VideoRecording.findById(recordingId);
    if (!recording || recording.cameraId.toString() !== cameraId) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }

    // Check if file exists
    if (!recording.filePath || !fs.existsSync(recording.filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Recording file not found'
      });
    }

    // Get file stats
    const stats = fs.statSync(recording.filePath);

    // Set response headers
    res.setHeader('Content-Type', `video/${recording.format}`);
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache');

    // Handle range requests for seeking
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunksize = (end - start) + 1;

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
      res.setHeader('Content-Length', chunksize);

      // Create read stream with range
      const stream = fs.createReadStream(recording.filePath, { start, end });
      stream.pipe(res);
    } else {
      // Stream entire file
      const stream = fs.createReadStream(recording.filePath);
      stream.pipe(res);
    }

  } catch (error) {
    console.error('Error streaming recording:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error streaming recording' 
    });
  }
});

/**
 * @route   GET /api/recordings/:id
 * @desc    Get a specific recording
 * @access  Private
 */
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const recording = await VideoRecording.findById(id)
      .populate('cameraId', 'name location');

    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }

    res.json({
      success: true,
      data: recording
    });

  } catch (error) {
    console.error('Error fetching recording:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching recording' 
    });
  }
});

/**
 * @route   GET /api/recordings/:id/stream
 * @desc    Stream a video recording
 * @access  Private
 */
router.get('/:id/stream', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const recording = await VideoRecording.findById(id);
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }

    // Check if local file exists
    if (!recording.filePath || !fs.existsSync(recording.filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Video file not found'
      });
    }

    // Get file stats
    const stats = fs.statSync(recording.filePath);

    // Set response headers
    res.setHeader('Content-Type', `video/${recording.format}`);
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Accept-Ranges', 'bytes');

    // Handle range requests for seeking
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunksize = (end - start) + 1;

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
      res.setHeader('Content-Length', chunksize);

      // Create read stream with range
      const stream = fs.createReadStream(recording.filePath, { start, end });
      stream.pipe(res);
    } else {
      // Stream entire file
      const stream = fs.createReadStream(recording.filePath);
      stream.pipe(res);
    }

  } catch (error) {
    console.error('Error streaming recording:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error streaming recording' 
    });
  }
});

/**
 * @route   DELETE /api/recordings/:id
 * @desc    Delete a recording
 * @access  Private
 */
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const recording = await VideoRecording.findById(id);
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'Recording not found'
      });
    }

    // Delete local file if exists
    if (recording.filePath && fs.existsSync(recording.filePath)) {
      fs.unlinkSync(recording.filePath);
    }

    // Delete recording record
    await VideoRecording.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Recording deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting recording:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting recording' 
    });
  }
});

/**
 * @route   GET /api/recordings/stats/overview
 * @desc    Get recording statistics overview
 * @access  Private
 */
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const { cameraId, startDate, endDate } = req.query;

    // Build query
    const query = { status: 'available' };
    
    if (cameraId) {
      query.cameraId = cameraId;
    }
    
    if (startDate && endDate) {
      query.startTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    // Get statistics
    const stats = await VideoRecording.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalRecordings: { $sum: 1 },
          totalDuration: { $sum: '$duration' },
          totalSize: { $sum: '$size' },
          avgDuration: { $avg: '$duration' },
          avgSize: { $avg: '$size' }
        }
      }
    ]);

    const result = {
      ...stats[0],
      totalDurationFormatted: formatDuration(stats[0]?.totalDuration || 0),
      avgDurationFormatted: formatDuration(stats[0]?.avgDuration || 0)
    };

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Error fetching recording stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching recording statistics' 
    });
  }
});

/**
 * @route   POST /api/recordings/cleanup
 * @desc    Clean up old recordings
 * @access  Private - Admin only
 */
router.post('/cleanup', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { retentionHours = 2 } = req.body;

    const cutoffTime = new Date(Date.now() - (retentionHours * 60 * 60 * 1000));
    
    // Find old recordings
    const oldRecordings = await VideoRecording.find({
      startTime: { $lt: cutoffTime },
      status: 'available'
    });

    let deletedCount = 0;

    for (const recording of oldRecordings) {
      try {
        // Delete local file if exists
        if (recording.filePath && fs.existsSync(recording.filePath)) {
          fs.unlinkSync(recording.filePath);
        }

        // Delete recording record
        await VideoRecording.findByIdAndDelete(recording._id);
        deletedCount++;
      } catch (error) {
        console.error(`❌ Error deleting old recording ${recording._id}:`, error);
      }
    }

    res.json({
      success: true,
      message: `Cleaned up ${deletedCount} old recordings`,
      data: { deletedCount }
    });

  } catch (error) {
    console.error('Error cleaning up recordings:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error cleaning up recordings' 
    });
  }
});

/**
 * Format duration in seconds to human readable format
 */
function formatDuration(seconds) {
  if (!seconds) return '00:00:00';
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

module.exports = router; 