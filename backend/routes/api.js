const express = require('express');
const router = express.Router();
const mlService = require('../services/ml_service');
const auth = require('../middleware/auth');
const twoFactorVerify = require('../middleware/twoFactorVerify');
const User = require('../models/User');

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

// Test route
router.get('/test', (req, res) => {
  res.json({ msg: 'API Route works' });
});

// Get user settings
router.get('/settings', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Combine notification preferences and other settings
    const settings = {
      emailNotifications: user.notifications.email,
      smsNotifications: user.notifications.sms,
      pushNotifications: user.notifications.push,
      emailAddress: user.email,
      phoneNumber: user.phone || '',
      anomalyThreshold: 0.7, // Default or fetch from system settings
      notificationInterval: 5 // Default or fetch from system settings
    };
    
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update user settings
router.put('/settings', auth, async (req, res) => {
  try {
    const {
      emailNotifications,
      smsNotifications,
      pushNotifications,
      emailAddress,
      phoneNumber,
      anomalyThreshold,
      notificationInterval
    } = req.body;
    
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Update notification preferences
    if (emailNotifications !== undefined) {
      user.notifications.email = emailNotifications;
    }
    
    if (smsNotifications !== undefined) {
      user.notifications.sms = smsNotifications;
    }
    
    if (pushNotifications !== undefined) {
      user.notifications.push = pushNotifications;
    }
    
    // Update contact information if provided
    if (emailAddress && emailAddress !== user.email) {
      // Check if email is already in use by another account
      const existingUser = await User.findOne({ email: emailAddress });
      if (existingUser && existingUser._id.toString() !== user._id.toString()) {
        return res.status(400).json({ msg: 'Email address already in use' });
      }
      
      user.email = emailAddress;
    }
    
    if (phoneNumber !== undefined) {
      user.phone = phoneNumber;
    }
    
    // Save user changes
    await user.save();
    
    // In a real application, you would also update system-wide settings
    // like anomalyThreshold and notificationInterval in a separate collection
    
    res.json({ msg: 'Settings updated successfully' });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 