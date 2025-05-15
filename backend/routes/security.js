const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');

// @route   GET api/security/assigned-areas
// @desc    Get areas assigned to security officer
// @access  Private (Security Officers only)
router.get('/assigned-areas', auth, async (req, res) => {
  try {
    // Check if user is security officer or admin
    if (req.user.role !== 'security_officer' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const userId = req.user.id;
    
    // Get user with populated responsible areas
    const user = await User.findById(userId)
      .populate({
        path: 'responsibleAreas.cameras',
        select: 'name location status'
      });
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    return res.json(user.responsibleAreas || []);
  } catch (err) {
    console.error('Error fetching assigned areas:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/security/assigned-cameras
// @desc    Get cameras assigned to security officer
// @access  Private (Security Officers only)
router.get('/assigned-cameras', auth, async (req, res) => {
  try {
    // Check if user is security officer or admin
    if (req.user.role !== 'security_officer' && req.user.role !== 'admin') {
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
    console.error('Error fetching assigned cameras:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/security/active-anomalies
// @desc    Get active anomalies for the security officer
// @access  Private (Security Officers only)
router.get('/active-anomalies', auth, async (req, res) => {
  try {
    // Check if user is security officer or admin
    if (req.user.role !== 'security_officer' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Use the method from User model to get assigned anomalies
    const anomalies = await user.getAssignedAnomalies();
    
    res.json(anomalies);
  } catch (err) {
    console.error('Error fetching active anomalies:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/security/shift
// @desc    Get current shift information
// @access  Private (Security Officers only)
router.get('/shift', auth, async (req, res) => {
  try {
    // Check if user is security officer or admin
    if (req.user.role !== 'security_officer' && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0-6 for Sunday-Saturday
    
    // Find current shift
    const currentShift = user.shifts && user.shifts.find(shift => {
      if (shift.day !== dayOfWeek) return false;
      
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const [startHour, startMin] = shift.startTime.split(':').map(Number);
      const [endHour, endMin] = shift.endTime.split(':').map(Number);
      
      const shiftStart = startHour * 60 + startMin;
      const shiftEnd = endHour * 60 + endMin;
      
      return currentTime >= shiftStart && currentTime <= shiftEnd;
    });
    
    res.json({
      isOnShift: !!currentShift,
      currentShift,
      allShifts: user.shifts || []
    });
  } catch (err) {
    console.error('Error fetching shift information:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 