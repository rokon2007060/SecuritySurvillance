const express = require('express');
const router = express.Router();
const cameraController = require('../controllers/cameraController');
const videoStreamController = require('../controllers/videoStreamController');
const WebSocket = require('ws');

// Get all cameras
router.get('/', cameraController.getCameras);

// Create a new camera
router.post('/', cameraController.createCamera);

// Update a camera
router.put('/:id', cameraController.updateCamera);

// Delete a camera
router.delete('/:id', cameraController.deleteCamera);

// Get camera stream
router.ws('/:cameraId/stream', videoStreamController.handleStream);

// Get active streams
router.get('/active-streams', (req, res) => {
  const activeStreams = videoStreamController.getActiveStreams();
  res.json({ activeStreams });
});

module.exports = router; 