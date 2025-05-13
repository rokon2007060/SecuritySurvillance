const express = require('express');
const router = express.Router();
const mlService = require('../services/ml_service');

// Test violence detection with a video file
router.get('/test-video', async (req, res) => {
  try {
    console.log('Test video endpoint called');
    const result = await mlService.testVideo();
    console.log('Test video result:', result);
    res.json(result);
  } catch (error) {
    console.error('Test video error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router; 