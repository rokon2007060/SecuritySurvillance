const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');
const AccessRequest = require('../models/AccessRequest');

// @route   GET api/gatekeeper/cameras
// @desc    Get cameras assigned to gatekeeper (entry points)
// @access  Private (Gatekeepers only)
router.get('/cameras', auth, async (req, res) => {
  try {
    // Check if user is gatekeeper or admin
    if (req.user.role !== 'gatekeeper' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Use the method from User model to get assigned cameras
    const cameras = await user.getAssignedCameras();
    
    res.json(cameras);
  } catch (err) {
    console.error('Error fetching gatekeeper cameras:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/gatekeeper/alerts
// @desc    Get alerts for the gatekeeper's areas
// @access  Private (Gatekeepers only)
router.get('/alerts', auth, async (req, res) => {
  try {
    // Check if user is gatekeeper or admin
    if (req.user.role !== 'gatekeeper' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Get the alerts relevant to the gatekeeper's entry points
    const anomalies = await user.getAssignedAnomalies();
    
    // Convert to the format expected by the frontend
    const alerts = anomalies.map(anomaly => ({
      _id: anomaly._id,
      type: anomaly.type,
      location: anomaly.location || (anomaly.cameraId && anomaly.cameraId.location) || 'Unknown',
      status: anomaly.status,
      timestamp: anomaly.timestamp,
      description: anomaly.description || `${anomaly.type} detected at entry point`,
      severityLevel: anomaly.severityLevel,
      cameraId: anomaly.cameraId && anomaly.cameraId._id,
      cameraName: anomaly.cameraId && anomaly.cameraId.name
    }));
    
    res.json(alerts);
  } catch (err) {
    console.error('Error fetching gatekeeper alerts:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST api/gatekeeper/alerts/:id/acknowledge
// @desc    Acknowledge an alert
// @access  Private (Gatekeepers only)
router.post('/alerts/:id/acknowledge', auth, async (req, res) => {
  try {
    // Check if user is gatekeeper or admin
    if (req.user.role !== 'gatekeeper' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const anomalyId = req.params.id;
    const userId = req.user.id;
    
    const anomaly = await Anomaly.findById(anomalyId);
    
    if (!anomaly) {
      return res.status(404).json({ msg: 'Alert not found' });
    }
    
    // Update the anomaly status
    anomaly.status = 'acknowledged';
    anomaly.acknowledgment = {
      acknowledgedBy: userId,
      acknowledgedAt: new Date(),
      notes: req.body.notes || 'Acknowledged by gatekeeper'
    };
    
    await anomaly.save();
    
    res.json({
      success: true,
      anomaly
    });
  } catch (err) {
    console.error('Error acknowledging alert:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST api/gatekeeper/access-request
// @desc    Submit a new access request
// @access  Private (Gatekeepers only)
router.post('/access-request', auth, async (req, res) => {
  try {
    // Check if user is gatekeeper or admin
    if (req.user.role !== 'gatekeeper' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const { name, id, reason, isPreApproved } = req.body;
    
    if (!name || !id || !reason) {
      return res.status(400).json({ msg: 'Please provide all required fields' });
    }
    
    // Create a new access request
    const newRequest = new AccessRequest({
      visitorName: name,
      visitorId: id,
      reason,
      isPreApproved,
      requestedBy: req.user.id,
      status: isPreApproved ? 'approved' : 'pending',
      entryPoint: req.body.entryPoint || 'Main Gate' // Default value
    });
    
    await newRequest.save();
    
    res.status(201).json({
      success: true,
      request: newRequest
    });
  } catch (err) {
    console.error('Error creating access request:', err.message);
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