const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ptzController = require('../controllers/ptzController');

// Move camera to preset position
router.post('/:cameraId/preset/:presetId', auth, ptzController.moveToPreset);

// Pan-tilt-zoom operation
router.post('/:cameraId/ptz', auth, ptzController.ptz);

// Move to absolute position
router.post('/:cameraId/absolute', auth, ptzController.absoluteMove);

// Auto-track anomaly
router.post('/:cameraId/track', auth, ptzController.trackAnomaly);

// Stop all movement
router.post('/:cameraId/stop', auth, ptzController.stopMovement);

module.exports = router; 