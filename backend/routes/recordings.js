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
 * @route   GET /api/recordings/camera/:cameraId/continuous
 * @desc    Stream continuous recording for a camera
 * @access  Private
 */
router.get('/camera/:cameraId/continuous', auth, async (req, res) => {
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

    // Get continuous recording file path
    const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
    const continuousFilePath = path.join(recordingDir, 'continuous.webm'); // Updated to WebM format

    // Check if file exists
    if (!fs.existsSync(continuousFilePath)) {
      console.log(`⚠️ Continuous recording file not found: ${continuousFilePath}`);
      
      // Check if there are archived files we can use
      const archiveDir = path.join(recordingDir, 'archive');
      
      if (fs.existsSync(archiveDir)) {
        const archivedFiles = fs.readdirSync(archiveDir)
          .filter(file => file.endsWith('.webm')) // Updated to WebM format
          .sort()
          .reverse(); // Get most recent first
        
        if (archivedFiles.length > 0) {
          const latestArchivedFile = path.join(archiveDir, archivedFiles[0]);
          console.log(`📦 Using archived file: ${latestArchivedFile}`);
          
          // Use the archived file path
          const filePath = latestArchivedFile;
          const stats = fs.statSync(filePath);
          
          // Set appropriate headers for WebM video streaming
          res.setHeader('Content-Type', 'video/webm');
          res.setHeader('Content-Length', stats.size);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD');
          res.setHeader('Access-Control-Allow-Headers', 'Range');

          // Handle range requests for video seeking
          const range = req.headers.range;
          if (range) {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
            const chunksize = (end - start) + 1;

            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
            res.setHeader('Content-Length', chunksize);

            const stream = fs.createReadStream(filePath, { start, end });
            stream.pipe(res);
          } else {
            // Stream entire file
            const stream = fs.createReadStream(filePath);
            stream.pipe(res);
          }
          return;
        } else {
          return res.status(404).json({
            success: false,
            message: 'Continuous recording file not found and no archived files available'
          });
        }
      } else {
      return res.status(404).json({
        success: false,
        message: 'Continuous recording file not found'
      });
      }
    }

    // Enhanced file validation
    const stats = fs.statSync(continuousFilePath);
    
    // Check if file is too small (likely corrupted)
    if (stats.size < 1024) {
      return res.status(404).json({
        success: false,
        message: 'Continuous recording file appears to be corrupted or empty'
      });
    }

    // Set appropriate headers for WebM video streaming
    res.setHeader('Content-Type', 'video/webm');
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD');
    res.setHeader('Access-Control-Allow-Headers', 'Range');

    // Handle range requests for seeking with enhanced error handling
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunksize = (end - start) + 1;

      // Validate range
      if (start >= stats.size || end >= stats.size || start > end) {
        return res.status(416).json({
          success: false,
          message: 'Requested range not satisfiable'
        });
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
      res.setHeader('Content-Length', chunksize);

      const stream = fs.createReadStream(continuousFilePath, { start, end });
      
      // Enhanced error handling for stream
      stream.on('error', (error) => {
        console.error(`❌ Stream error for camera ${cameraId}:`, error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Error streaming continuous recording'
          });
        }
      });
      
      stream.pipe(res);
    } else {
      // Stream the entire file with enhanced error handling
      const stream = fs.createReadStream(continuousFilePath);
      
      stream.on('error', (error) => {
        console.error(`❌ Stream error for camera ${cameraId}:`, error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Error streaming continuous recording'
          });
        }
      });
      
      stream.pipe(res);
    }

  } catch (error) {
    console.error('Error streaming continuous recording:', error);
    res.status(500).json({
      success: false,
      message: 'Error streaming continuous recording'
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/continuous/info
 * @desc    Get continuous recording information with enhanced details
 * @access  Private
 */
router.get('/camera/:cameraId/continuous/info', auth, async (req, res) => {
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

    // Get continuous recording
    const recording = await VideoRecording.getContinuousRecording(cameraId);
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'No continuous recording found for this camera'
      });
    }

    // Enhanced file stats with integrity checks
    let fileStats = null;
    let archiveStats = null;
    let integrityStatus = 'unknown';
    
    if (recording.filePath && fs.existsSync(recording.filePath)) {
      const stats = fs.statSync(recording.filePath);
      fileStats = {
        size: stats.size,
        sizeString: formatFileSize(stats.size),
        modified: stats.mtime,
        exists: true,
        isCorrupted: stats.size < 1024 // Less than 1KB is likely corrupted
      };
      integrityStatus = fileStats.isCorrupted ? 'corrupted' : 'valid';
    } else {
      fileStats = {
        exists: false,
        size: 0,
        sizeString: '0 Bytes',
        modified: null,
        isCorrupted: false
      };
      integrityStatus = 'missing';
    }

    // Check archive directory for additional files
    const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
    const archiveDir = path.join(recordingDir, 'archive');
    
    if (fs.existsSync(archiveDir)) {
      const archivedFiles = fs.readdirSync(archiveDir)
        .filter(file => file.endsWith('.mp4'))
        .map(file => {
          const filePath = path.join(archiveDir, file);
          const stats = fs.statSync(filePath);
          return {
            name: file,
            path: filePath,
            size: stats.size,
            sizeString: formatFileSize(stats.size),
            modified: stats.mtime
          };
        })
        .sort((a, b) => b.modified.getTime() - a.modified.getTime()); // Sort by date, newest first
      
      archiveStats = {
        directoryExists: true,
        fileCount: archivedFiles.length,
        totalSize: archivedFiles.reduce((sum, file) => sum + file.size, 0),
        totalSizeString: formatFileSize(archivedFiles.reduce((sum, file) => sum + file.size, 0)),
        files: archivedFiles
      };
    } else {
      archiveStats = {
        directoryExists: false,
        fileCount: 0,
        totalSize: 0,
        totalSizeString: '0 Bytes',
        files: []
      };
    }

    // Get recording session info if available
    const automatedRecordingService = require('../services/automatedRecordingService');
    const session = automatedRecordingService.getRecordingSession(cameraId);
    const isCurrentlyRecording = session && session.isRecording;

    res.json({
      success: true,
      data: {
        camera: {
          id: camera._id,
          name: camera.name,
          type: camera.type,
          location: camera.location,
          status: camera.status
        },
        recording: {
          id: recording._id,
          startTime: recording.startTime,
          status: recording.status,
          isContinuous: recording.isContinuous,
          rotationCount: recording.rotationCount,
          previousFilePath: recording.previousFilePath,
          filePath: recording.filePath,
          streamType: recording.streamType,
          fallbackUsed: recording.fallbackUsed,
          streamDescription: recording.streamDescription,
          fileStats,
          integrityStatus
        },
        session: {
          isCurrentlyRecording,
          startTime: session?.startTime,
          lastHealthCheck: session?.lastHealthCheck,
          streamType: session?.streamType,
          fallbackUsed: session?.fallbackUsed,
          streamDescription: session?.streamDescription
        },
        archive: archiveStats,
        system: {
          timestamp: new Date(),
          serverTime: Date.now()
        }
      }
    });

  } catch (error) {
    console.error('Error getting continuous recording info:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting continuous recording information'
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/continuous/health
 * @desc    Get continuous recording health status
 * @access  Private
 */
router.get('/camera/:cameraId/continuous/health', auth, async (req, res) => {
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

    // Get automated recording service
    const automatedRecordingService = require('../services/automatedRecordingService');
    
    // Get recording session
    const session = automatedRecordingService.getRecordingSession(cameraId);
    const isCurrentlyRecording = session && session.isRecording;
    
    // Get offline periods
    const offlinePeriods = automatedRecordingService.getOfflinePeriods(cameraId);
    const isCurrentlyOffline = automatedRecordingService.isCameraOffline(cameraId);

    // Get continuous recording
    const recording = await VideoRecording.getContinuousRecording(cameraId);
    
    // Check file health
    let fileHealth = {
      exists: false,
      size: 0,
      lastModified: null,
      isCorrupted: false
    };

    if (recording && recording.filePath && fs.existsSync(recording.filePath)) {
      const stats = fs.statSync(recording.filePath);
      fileHealth = {
        exists: true,
        size: stats.size,
        lastModified: stats.mtime,
        isCorrupted: stats.size < 1024
      };
    }

    // Calculate health score
    let healthScore = 0;
    let healthStatus = 'unknown';
    let healthIssues = [];

    if (isCurrentlyRecording) {
      healthScore += 40;
    } else {
      healthIssues.push('Not currently recording');
    }

    if (fileHealth.exists && !fileHealth.isCorrupted) {
      healthScore += 30;
    } else if (fileHealth.isCorrupted) {
      healthIssues.push('Recording file appears corrupted');
    } else {
      healthIssues.push('Recording file missing');
    }

    if (!isCurrentlyOffline) {
      healthScore += 20;
    } else {
      healthIssues.push('Camera currently offline');
    }

    if (offlinePeriods.length === 0) {
      healthScore += 10;
    } else {
      healthIssues.push(`${offlinePeriods.length} offline periods detected`);
    }

    // Determine health status
    if (healthScore >= 90) {
      healthStatus = 'excellent';
    } else if (healthScore >= 70) {
      healthStatus = 'good';
    } else if (healthScore >= 50) {
      healthStatus = 'fair';
    } else {
      healthStatus = 'poor';
    }

    res.json({
      success: true,
      data: {
        camera: {
          id: camera._id,
          name: camera.name,
          type: camera.type
        },
        health: {
          score: healthScore,
          status: healthStatus,
          issues: healthIssues,
          timestamp: new Date()
        },
        recording: {
          isCurrentlyRecording,
          session: session ? {
            startTime: session.startTime,
            lastHealthCheck: session.lastHealthCheck,
            streamType: session.streamType,
            fallbackUsed: session.fallbackUsed
          } : null
        },
        file: fileHealth,
        offline: {
          isCurrentlyOffline,
          periods: offlinePeriods,
          periodCount: offlinePeriods.length
        }
      }
    });

  } catch (error) {
    console.error('Error getting continuous recording health:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting continuous recording health'
    });
  }
});

/**
 * @route   POST /api/recordings/camera/:cameraId/continuous/restart
 * @desc    Restart continuous recording for a camera
 * @access  Private
 */
router.post('/camera/:cameraId/continuous/restart', auth, async (req, res) => {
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

    // Get automated recording service
    const automatedRecordingService = require('../services/automatedRecordingService');
    
    // Restart recording
    const result = await automatedRecordingService.restartRecording(cameraId);
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Continuous recording restarted successfully',
        data: result
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message || 'Failed to restart continuous recording'
      });
    }

  } catch (error) {
    console.error('Error restarting continuous recording:', error);
    res.status(500).json({
      success: false,
      message: 'Error restarting continuous recording'
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/continuous/stream
 * @desc    Stream continuous recording for a camera with temporary token authentication
 * @access  Private (but allows video element access)
 */
router.get('/camera/:cameraId/continuous/stream', async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { token } = req.query;

    // Verify temporary token
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Temporary token required'
      });
    }

    // Simple token verification (in production, use proper JWT)
    const expectedToken = process.env.TEMP_STREAM_TOKEN || 'temp-stream-token-2024';
    if (token !== expectedToken) {
      return res.status(401).json({
        success: false,
        message: 'Invalid temporary token'
      });
    }

    // Verify camera exists
    const camera = await Camera.findById(cameraId);
    if (!camera) {
      return res.status(404).json({
        success: false,
        message: 'Camera not found'
      });
    }

    // Get continuous recording
    const recording = await VideoRecording.getContinuousRecording(cameraId);
    if (!recording) {
      return res.status(404).json({
        success: false,
        message: 'No continuous recording found for this camera'
      });
    }

    // Enhanced file integrity check
    if (!recording.filePath || !fs.existsSync(recording.filePath)) {
      console.log(`⚠️ Continuous recording file not found: ${recording.filePath}`);
      
      // Check if there are archived files we can use
      const recordingDir = path.join(__dirname, '../uploads/recordings', cameraId.toString());
      const archiveDir = path.join(recordingDir, 'archive');
      
      if (fs.existsSync(archiveDir)) {
        const archivedFiles = fs.readdirSync(archiveDir)
          .filter(file => file.endsWith('.mp4'))
          .sort()
          .reverse(); // Get most recent first
        
        if (archivedFiles.length > 0) {
          const latestArchivedFile = path.join(archiveDir, archivedFiles[0]);
          console.log(`📦 Using archived file: ${latestArchivedFile}`);
          
          // Update recording record to point to archived file
          recording.filePath = latestArchivedFile;
          await recording.save();
        } else {
          return res.status(404).json({
            success: false,
            message: 'Continuous recording file not found and no archived files available'
          });
        }
      } else {
        return res.status(404).json({
          success: false,
          message: 'Continuous recording file not found'
        });
      }
    }

    // Enhanced file validation
    const stats = fs.statSync(recording.filePath);
    
    // Check if file is too small (likely corrupted)
    if (stats.size < 1024) {
      return res.status(404).json({
        success: false,
        message: 'Continuous recording file appears to be corrupted or empty'
      });
    }

    // Set headers for video streaming with enhanced caching
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Length', stats.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Continuous-Recording', 'true');
    res.setHeader('X-Camera-Id', cameraId);
    res.setHeader('X-Recording-Id', recording._id.toString());

    // Handle range requests for seeking with enhanced error handling
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunksize = (end - start) + 1;

      // Validate range
      if (start >= stats.size || end >= stats.size || start > end) {
        return res.status(416).json({
          success: false,
          message: 'Requested range not satisfiable'
        });
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stats.size}`);
      res.setHeader('Content-Length', chunksize);

      const stream = fs.createReadStream(recording.filePath, { start, end });
      
      // Enhanced error handling for stream
      stream.on('error', (error) => {
        console.error(`❌ Stream error for camera ${cameraId}:`, error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Error streaming continuous recording'
          });
        }
      });
      
      stream.pipe(res);
    } else {
      // Stream the entire file with enhanced error handling
      const stream = fs.createReadStream(recording.filePath);
      
      stream.on('error', (error) => {
        console.error(`❌ Stream error for camera ${cameraId}:`, error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Error streaming continuous recording'
          });
        }
      });
      
      stream.pipe(res);
    }

  } catch (error) {
    console.error('Error streaming continuous recording:', error);
    res.status(500).json({
      success: false,
      message: 'Error streaming continuous recording'
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/continuous/token
 * @desc    Get temporary token for video streaming
 * @access  Private
 */
router.get('/camera/:cameraId/continuous/token', async (req, res) => {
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

    // Generate temporary token (in production, use proper JWT with expiration)
    const tempToken = process.env.TEMP_STREAM_TOKEN || 'temp-stream-token-2024';
    
    // Create streaming URL with token
    const streamUrl = `/api/recordings/camera/${cameraId}/continuous/stream?token=${tempToken}`;

    res.json({
      success: true,
      data: {
        streamUrl,
        token: tempToken,
        expiresIn: 3600 // 1 hour
      }
    });

  } catch (error) {
    console.error('Error generating streaming token:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating streaming token'
    });
  }
});

/**
 * @route   GET /api/recordings/camera/:cameraId/trimming/config
 * @desc    Get auto-trimming configuration for a camera
 * @access  Private
 */
router.get('/camera/:cameraId/trimming/config', auth, async (req, res) => {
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

    // Get automated recording service
    const automatedRecordingService = require('../services/automatedRecordingService');
    
    // Get current recording session
    const session = automatedRecordingService.getRecordingSession(cameraId);
    const isCurrentlyRecording = session && session.isRecording;
    
    // Get current file size if recording exists
    let currentFileSize = 0;
    let currentFileSizeGB = 0;
    
    if (session && session.filePath && fs.existsSync(session.filePath)) {
      const stats = fs.statSync(session.filePath);
      currentFileSize = stats.size;
      currentFileSizeGB = currentFileSize / (1024 * 1024 * 1024);
    }

    res.json({
      success: true,
      data: {
        camera: {
          id: camera._id,
          name: camera.name,
          type: camera.type
        },
        trimming: {
          enabled: isCurrentlyRecording,
          maxSizeGB: automatedRecordingService.MAX_RECORDING_SIZE_GB,
          maxSizeBytes: automatedRecordingService.MAX_RECORDING_SIZE_BYTES,
          checkIntervalMs: automatedRecordingService.TRIM_CHECK_INTERVAL,
          keepDurationMinutes: 30
        },
        current: {
          isRecording: isCurrentlyRecording,
          fileSize: currentFileSize,
          fileSizeGB: currentFileSizeGB,
          lastTrimTime: session?.lastTrimTime ? new Date(session.lastTrimTime) : null
        }
      }
    });

  } catch (error) {
    console.error('Error getting trimming config:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting trimming configuration'
    });
  }
});

/**
 * @route   POST /api/recordings/camera/:cameraId/trimming/trim
 * @desc    Manually trigger trimming for a camera
 * @access  Private
 */
router.post('/camera/:cameraId/trimming/trim', auth, async (req, res) => {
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

    // Get automated recording service
    const automatedRecordingService = require('../services/automatedRecordingService');
    
    // Get current recording session
    const session = automatedRecordingService.getRecordingSession(cameraId);
    if (!session || !session.isRecording) {
      return res.status(400).json({
        success: false,
        message: 'No active recording found for this camera'
      });
    }

    // Check if file exists and get its size
    if (!session.filePath || !fs.existsSync(session.filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Recording file not found'
      });
    }

    const stats = fs.statSync(session.filePath);
    const fileSizeGB = stats.size / (1024 * 1024 * 1024);

    // Only trim if file is larger than 1GB (to avoid unnecessary trimming)
    if (fileSizeGB < 1) {
      return res.status(400).json({
        success: false,
        message: `File is only ${fileSizeGB.toFixed(2)}GB, no trimming needed`
      });
    }

    // Trigger manual trimming
    await automatedRecordingService.trimRecording(cameraId, session.filePath);

    res.json({
      success: true,
      message: 'Manual trimming completed successfully',
      data: {
        originalSizeGB: fileSizeGB,
        newSizeGB: (fs.statSync(session.filePath).size / (1024 * 1024 * 1024)).toFixed(2)
      }
    });

  } catch (error) {
    console.error('Error during manual trimming:', error);
    res.status(500).json({
      success: false,
      message: 'Error during manual trimming'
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

/**
 * Format file size in bytes to human readable format
 */
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

module.exports = router; 