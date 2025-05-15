const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');
const AccessRequest = require('../models/AccessRequest');
const mongoose = require('mongoose');

// Role middleware for gatekeepers
const gatekeeperRequired = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || user.role !== 'gatekeeper') {
      return res.status(403).json({ msg: 'Access denied: Gatekeeper role required' });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route   GET api/gatekeeper/cameras
// @desc    Get cameras assigned to gatekeeper
// @access  Private (Gatekeeper)
router.get('/cameras', auth, gatekeeperRequired, async (req, res) => {
  try {
    const cameras = await Camera.find({
      status: 'active',
      accessLevel: { $in: ['public', 'restricted'] }
    });

    res.json(cameras);
  } catch (err) {
    console.error('Error fetching gatekeeper cameras:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/gatekeeper/alerts
// @desc    Get entrance alerts for gatekeeper
// @access  Private (Gatekeeper)
router.get('/alerts', auth, gatekeeperRequired, async (req, res) => {
  try {
    // Get cameras accessible to the user
    const user = await User.findById(req.user.id);
    const cameras = await user.getAssignedCameras();
    const cameraIds = cameras.map(c => c._id);
    
    // Get recent anomalies for these cameras
    const alerts = await Anomaly.find({
      cameraId: { $in: cameraIds },
      timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
    })
    .sort({ timestamp: -1 })
    .limit(20);
    
    res.json(alerts);
  } catch (err) {
    console.error('Error fetching gatekeeper alerts:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST api/gatekeeper/alerts/:id/acknowledge
// @desc    Acknowledge an alert
// @access  Private (Gatekeeper)
router.post('/alerts/:id/acknowledge', auth, gatekeeperRequired, async (req, res) => {
  try {
    const anomaly = await Anomaly.findById(req.params.id);
    
    if (!anomaly) {
      return res.status(404).json({ msg: 'Alert not found' });
    }
    
    const acknowledged = await anomaly.acknowledge(req.user.id, req.body.notes);
    
    if (acknowledged) {
      res.json({ msg: 'Alert acknowledged', anomaly });
    } else {
      res.status(400).json({ msg: 'Alert could not be acknowledged' });
    }
  } catch (err) {
    console.error('Error acknowledging alert:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST api/gatekeeper/access-request
// @desc    Submit an access request
// @access  Private (Gatekeeper)
router.post('/access-request', auth, gatekeeperRequired, async (req, res) => {
  try {
    const { name, id, reason, isPreApproved } = req.body;
    
    // Validate input
    if (!name || !id || !reason) {
      return res.status(400).json({ msg: 'Please provide name, ID, and reason for visit' });
    }
    
    // Save access request to database (assuming you have an AccessRequest model)
    // This is a mock implementation
    const accessRequest = {
      visitorName: name,
      visitorId: id,
      reason,
      isPreApproved,
      requestedBy: req.user.id,
      status: isPreApproved ? 'approved' : 'pending',
      timestamp: new Date()
    };
    
    // In a real implementation, you'd save this to the database
    // const newRequest = new AccessRequest(accessRequest);
    // await newRequest.save();
    
    res.json({ msg: 'Access request submitted successfully', accessRequest });
  } catch (err) {
    console.error('Error submitting access request:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/gatekeeper/access-requests
// @desc    Get all access requests submitted by this gatekeeper
// @access  Private (Gatekeepers only)
router.get('/access-requests', auth, async (req, res) => {
  try {
    // Check if user is gatekeeper or admin
    if (req.user.role !== 'gatekeeper' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const requests = await AccessRequest.find({ requestedBy: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50); // Limit to last 50 requests
    
    res.json(requests);
  } catch (err) {
    console.error('Error fetching access requests:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 