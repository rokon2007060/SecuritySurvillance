const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');
const { check, validationResult } = require('express-validator');
const mongoose = require('mongoose');

// All routes in this file require authentication and admin role
router.use(auth, roleAuth('admin'));

/**
 * @route   GET /api/user-management
 * @desc    Get all users with optional filtering
 * @access  Private (Admin only)
 */
router.get('/', async (req, res) => {
  try {
    const { role, status, sortBy, order } = req.query;
    
    // Build query based on filters
    let query = {};
    
    if (role && ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'].includes(role)) {
      query.role = role;
    }
    
    if (status && ['active', 'inactive', 'suspended'].includes(status)) {
      query.status = status;
    }
    
    // Build sort options
    let sortOptions = {};
    if (sortBy) {
      sortOptions[sortBy] = order === 'desc' ? -1 : 1;
    } else {
      sortOptions = { createdAt: -1 };
    }
    
    const users = await User.find(query)
      .select('-password')
      .sort(sortOptions);
    
    res.json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (err) {
    console.error('Error fetching users:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/user-management/:id
 * @desc    Get a single user by ID
 * @access  Private (Admin only)
 */
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    res.json({
      success: true,
      data: user
    });
  } catch (err) {
    console.error('Error fetching user:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   POST /api/user-management
 * @desc    Create a new user
 * @access  Private (Admin only)
 */
router.post('/', [
  check('username', 'Username is required').not().isEmpty(),
  check('email', 'Please include a valid email').isEmail(),
  check('password', 'Password must be at least 6 characters').isLength({ min: 6 }),
  check('role', 'Role must be valid').isIn(['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'])
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { 
    username, 
    email, 
    password, 
    confirmPassword,
    role, 
    firstName, 
    lastName, 
    phone,
    notifications,
    preferences,
    cameraAssignments,
    responsibleAreas,
    escalationLevel,
    shifts
  } = req.body;

  // Validate password confirmation if provided
  if (confirmPassword && password !== confirmPassword) {
    return res.status(400).json({ 
      success: false, 
      message: 'Passwords do not match' 
    });
  }

  try {
    // Check if user already exists
    let user = await User.findOne({ $or: [{ email }, { username }] });

    if (user) {
      return res.status(400).json({ 
        success: false, 
        message: 'User already exists with that username or email' 
      });
    }

    user = new User({
      username,
      email,
      password,
      role: role || 'viewer',
      firstName: firstName || '',
      lastName: lastName || '',
      phone: phone || '',
      createdBy: req.user.id,
      emailVerified: true, // Admin-created accounts don't need email verification
      requirePasswordChange: true, // User will need to change password on first login
      notifications: notifications || {
        email: true,
        sms: false,
        push: true
      },
      preferences: preferences || {},
      status: 'active'
    });
    
    // Add optional fields if provided
    if (cameraAssignments && Array.isArray(cameraAssignments)) {
      user.cameraAssignments = cameraAssignments;
    }
    
    if (responsibleAreas && Array.isArray(responsibleAreas)) {
      user.responsibleAreas = responsibleAreas;
    }
    
    if (escalationLevel) {
      user.escalationLevel = escalationLevel;
    }
    
    if (shifts && Array.isArray(shifts)) {
      user.shifts = shifts;
    }

    await user.save();

    res.status(201).json({
      success: true,
      data: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      },
      message: 'User created successfully'
    });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   PUT /api/user-management/:id
 * @desc    Update a user
 * @access  Private (Admin only)
 */
router.put('/:id', async (req, res) => {
  try {
    const {
      username,
      email,
      role,
      firstName,
      lastName,
      phone,
      notifications,
      preferences,
      cameraAssignments,
      responsibleAreas,
      escalationLevel,
      shifts,
      status
    } = req.body;

    // Find user
    let user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Don't allow demoting the last admin
    if (user.role === 'admin' && role && role !== 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({ 
          success: false, 
          message: 'Cannot demote the last admin user' 
        });
      }
    }

    // Update fields if provided
    if (username) {
      // Check if username is taken by another user
      const existingUser = await User.findOne({ username, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({ 
          success: false, 
          message: 'Username is already taken' 
        });
      }
      user.username = username;
    }

    if (email) {
      // Check if email is taken by another user
      const existingUser = await User.findOne({ email, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email is already taken' 
        });
      }
      user.email = email.toLowerCase();
    }

    if (role) user.role = role;
    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (phone !== undefined) user.phone = phone;
    if (notifications) user.notifications = { ...user.notifications, ...notifications };
    if (preferences) user.preferences = { ...user.preferences, ...preferences };
    if (status && ['active', 'inactive', 'suspended'].includes(status)) {
      user.status = status;
    }

    // Handle more complex fields
    if (cameraAssignments && Array.isArray(cameraAssignments)) {
      user.cameraAssignments = cameraAssignments;
    }

    if (responsibleAreas && Array.isArray(responsibleAreas)) {
      user.responsibleAreas = responsibleAreas;
    }

    if (escalationLevel) {
      user.escalationLevel = escalationLevel;
    }

    if (shifts && Array.isArray(shifts)) {
      user.shifts = shifts;
    }

    await user.save();

    res.json({
      success: true,
      data: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      },
      message: 'User updated successfully'
    });
  } catch (err) {
    console.error('Error updating user:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   DELETE /api/user-management/:id
 * @desc    Delete a user
 * @access  Private (Admin only)
 */
router.delete('/:id', async (req, res) => {
  try {
    // Find user
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Don't allow deleting the last admin
    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(400).json({ 
          success: false, 
          message: 'Cannot delete the last admin user' 
        });
      }
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ 
      success: true, 
      message: 'User deleted successfully' 
    });
  } catch (err) {
    console.error('Error deleting user:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   PUT /api/user-management/:id/reset-password
 * @desc    Reset a user's password (admin action)
 * @access  Private (Admin only)
 */
router.put('/:id/reset-password', async (req, res) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'New password must be at least 6 characters' 
      });
    }

    // Find user
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Set new password and require change
    user.password = newPassword;
    user.requirePasswordChange = true;

    await user.save();

    res.json({ 
      success: true, 
      message: 'Password reset successfully. User will be required to change it on next login.' 
    });
  } catch (err) {
    console.error('Error resetting password:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/user-management/stats
 * @desc    Get user statistics
 * @access  Private (Admin only)
 */
router.get('/stats/summary', async (req, res) => {
  try {
    // Get counts by role
    const roleCounts = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);

    // Get counts by status
    const statusCounts = await User.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Get recently added users
    const recentUsers = await User.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('-password');

    // Get recently active users
    const activeUsers = await User.find()
      .sort({ lastLogin: -1 })
      .limit(5)
      .select('-password');

    res.json({
      success: true,
      data: {
        roleCounts: roleCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        statusCounts: statusCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        recentUsers,
        activeUsers
      }
    });
  } catch (err) {
    console.error('Error fetching user stats:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router; 