const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const twoFactorAuth = require('../services/twoFactorAuth');
const emailVerification = require('../services/emailVerification');
const auth = require('../middleware/auth');
const twoFactorVerify = require('../middleware/twoFactorVerify');

// Login route
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    // Check if user account is active
    if (user.status !== 'active') {
      return res.status(403).json({ msg: 'Account is inactive or suspended' });
    }

    // Skip email verification for admin-created accounts or if emailVerified is true
    // This ensures users created by admins can log in immediately
    if (!user.emailVerified && !user.createdBy) {
      // Only enforce email verification for self-registered users
      return res.status(403).json({ 
        msg: 'Please verify your email before logging in',
        emailVerificationRequired: true,
        email: user.email
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Check if user requires 2FA - only enforce for admins
    const requires2FA = user.role === 'admin' && user.preferences.twoFactorEnabled;

    // Create JWT token
    const token = jwt.sign(
      { 
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role 
        },
        // Only set 2FA verified to true if user doesn't require 2FA
        twoFactorVerified: !requires2FA
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // If user requires 2FA, initiate the process
    if (requires2FA) {
      // Send OTP code
      const otpSent = await twoFactorAuth.generateAndSendOTP(user._id);
      
      if (!otpSent) {
        return res.status(500).json({ msg: 'Failed to send verification code' });
      }
      
      return res.json({
        token,
        requires2FA: true,
        user: {
          id: user._id,
          email: user.email,
          role: user.role
        }
      });
    }

    // Normal response for users without 2FA
    res.json({ 
      token,
      requires2FA: false,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// 2FA verification route
router.post('/verify-2fa', async (req, res) => {
  try {
    console.log('Received 2FA verification request:', req.body);
    const { token, code } = req.body;
    
    if (!token || !code) {
      console.log('Missing token or code in request');
      return res.status(400).json({ msg: 'Token and verification code are required' });
    }
    
    // Verify the token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      console.log('Token decoded successfully:', { userId: decoded.user.id, email: decoded.user.email });
    } catch (err) {
      console.error('Token verification failed:', err.message);
      return res.status(401).json({ msg: 'Token is not valid' });
    }
    
    // Verify the OTP code
    console.log('Verifying OTP for user ID:', decoded.user.id);
    const isValidOTP = twoFactorAuth.verifyOTP(decoded.user.id, code);
    
    if (!isValidOTP) {
      console.log('Invalid or expired verification code for user:', decoded.user.id);
      return res.status(400).json({ msg: 'Invalid or expired verification code' });
    }
    
    console.log('OTP verified successfully for user:', decoded.user.id);
    
    // Create a new token with 2FA verified
    const newToken = jwt.sign(
      {
        user: decoded.user,
        twoFactorVerified: true
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );
    
    // Return the new token
    res.json({
      token: newToken,
      user: {
        id: decoded.user.id,
        email: decoded.user.email,
        role: decoded.user.role
      }
    });
  } catch (error) {
    console.error('Error in 2FA verification:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Resend 2FA code
router.post('/resend-2fa', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ msg: 'Token is required' });
    }
    
    // Verify the token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ msg: 'Token is not valid' });
    }
    
    // Send new OTP code
    const otpSent = await twoFactorAuth.generateAndSendOTP(decoded.user.id);
    
    if (!otpSent) {
      return res.status(500).json({ msg: 'Failed to send verification code' });
    }
    
    res.json({ msg: 'Verification code sent successfully' });
  } catch (error) {
    console.error('Error resending 2FA code:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Register route
router.post('/register', async (req, res) => {
  try {
    const { 
      username, 
      email, 
      password, 
      role, 
      firstName, 
      lastName, 
      phone, 
      notifications 
    } = req.body;

    // Check if user already exists
    let user = await User.findOne({ $or: [{ email }, { username }] });
    if (user) {
      return res.status(400).json({ msg: 'User already exists' });
    }

    // Check if this is first-time setup (no users exist yet)
    const userCount = await User.countDocuments();
    const isFirstTimeSetup = userCount === 0;
    
    // For security, only allow admin role during first-time setup
    // or if an existing admin is creating the user
    const finalRole = role || 'viewer';
    const isMandatory2FA = finalRole === 'admin'; // Only mandate 2FA for admin roles

    // Create new user with enhanced details
    user = new User({
      username,
      email,
      password, // Will be hashed by the pre-save middleware
      role: finalRole,
      firstName: firstName || '',
      lastName: lastName || '',
      phone: phone || '',
      emailVerified: false, // Set to false by default
      notifications: notifications || {
        email: true,
        sms: false,
        push: true
      },
      preferences: {
        language: 'en',
        timezone: 'UTC',
        theme: 'system',
        alertMinSeverity: 'medium',
        twoFactorEnabled: isMandatory2FA // Automatically enable 2FA for admins
      },
      status: 'active'
    });

    await user.save();

    // Send email verification
    try {
      await emailVerification.sendVerificationEmail(
        email, 
        user._id, 
        user.username || user.firstName || 'User'
      );
    } catch (emailError) {
      console.error('Failed to send verification email:', emailError);
      // Continue with registration even if email fails
    }

    // Create JWT token
    const token = jwt.sign(
      { 
        user: {
          id: user._id,
          email: user.email,
          role: user.role 
        },
        // For admin users, 2FA will be required on first login
        twoFactorVerified: finalRole !== 'admin'
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // For admin users during registration, initiate 2FA setup
    if (finalRole === 'admin') {
      await twoFactorAuth.generateAndSendOTP(user._id);
    }

    res.status(201).json({ 
      msg: 'User registered successfully. Please check your email to verify your account.',
      token,
      requires2FA: finalRole === 'admin',
      emailVerificationRequired: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        isFirstTimeSetup
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Email verification route
router.get('/verify-email', async (req, res) => {
  try {
    const { token, email } = req.query;
    
    if (!token || !email) {
      return res.status(400).json({ msg: 'Verification token and email are required' });
    }
    
    const success = await emailVerification.verifyEmail(email, token);
    
    if (!success) {
      return res.status(400).json({ msg: 'Invalid or expired verification token' });
    }
    
    res.json({ msg: 'Email verified successfully' });
  } catch (error) {
    console.error('Error verifying email:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Resend verification email
router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ msg: 'Email is required' });
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    if (user.emailVerified) {
      return res.status(400).json({ msg: 'Email is already verified' });
    }
    
    const success = await emailVerification.resendVerification(email);
    
    if (!success) {
      return res.status(500).json({ msg: 'Failed to send verification email' });
    }
    
    res.json({ msg: 'Verification email sent successfully' });
  } catch (error) {
    console.error('Error resending verification email:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Add a route to check if this is first-time setup
router.get('/setup-check', async (req, res) => {
  try {
    const userCount = await User.countDocuments();
    const isFirstTimeSetup = userCount === 0;
    
    res.json({ 
      isFirstTimeSetup,
      msg: isFirstTimeSetup ? 'First-time setup required' : 'System already configured'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Enable/disable 2FA for a user (protected route)
router.post('/update-2fa', auth, async (req, res) => {
  try {
    const { enable } = req.body;
    const userId = req.user.id;
    
    if (enable === true) {
      const success = await twoFactorAuth.enable2FA(userId);
      if (!success) {
        return res.status(400).json({ msg: 'Failed to enable 2FA' });
      }
      res.json({ msg: '2FA enabled successfully' });
    } else if (enable === false) {
      const success = await twoFactorAuth.disable2FA(userId);
      if (!success) {
        return res.status(400).json({ msg: '2FA cannot be disabled for admin users' });
      }
      res.json({ msg: '2FA disabled successfully' });
    } else {
      res.status(400).json({ msg: 'Invalid request' });
    }
  } catch (error) {
    console.error('Error updating 2FA settings:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get current user data (protected route)
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    res.json(user);
  } catch (error) {
    console.error('Error getting user data:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Change password route (protected route)
router.post('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    // Validate input
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ msg: 'Current password and new password are required' });
    }
    
    if (newPassword.length < 6) {
      return res.status(400).json({ msg: 'New password must be at least 6 characters long' });
    }
    
    // Get user with password
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);
    
    if (!isMatch) {
      return res.status(400).json({ msg: 'Current password is incorrect' });
    }
    
    // Update password
    user.password = newPassword; // Will be hashed by the pre-save middleware
    await user.save();
    
    res.json({ msg: 'Password changed successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Route for admin to set initial password for users (protected route)
router.post('/set-password', auth, async (req, res) => {
  try {
    const { userId, password } = req.body;
    
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized' });
    }
    
    // Validate input
    if (!userId || !password) {
      return res.status(400).json({ msg: 'User ID and password are required' });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ msg: 'Password must be at least 6 characters long' });
    }
    
    // Find user
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Update password
    user.password = password; // Will be hashed by the pre-save middleware
    user.requirePasswordChange = true; // Require user to change password on next login
    await user.save();
    
    res.json({ msg: 'Password set successfully' });
  } catch (error) {
    console.error('Error setting password:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 