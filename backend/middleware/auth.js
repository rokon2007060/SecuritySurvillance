/**
 * Authentication Middleware
 * 
 * This middleware verifies the JWT token for protected routes.
 * It does not check for 2FA verification - use twoFactorVerify middleware for that.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Authentication middleware
module.exports = async function(req, res, next) {
  // Get token from header
  const token = req.header('x-auth-token');

  // Check if no token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    
    // Add user from payload to request object
    req.user = decoded.user;
    
    // Add 2FA verification status
    req.twoFactorVerified = decoded.twoFactorVerified || false;
    
    // Load additional user data from database
    try {
      const user = await User.findById(req.user.id).select('-password');
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }
      
      // Check if user is active
      if (user.status !== 'active') {
        return res.status(403).json({ msg: 'Account is inactive or suspended' });
      }
      
      // Attach the full user model to the request for permission checking
      req.userModel = user;
      
      // Update last active timestamp
      user.lastActive = new Date();
      await user.save();
      
      next();
    } catch (err) {
      console.error('Error fetching user data:', err.message);
      // Still allow the request to proceed with the JWT info
    next();
    }
  } catch (err) {
    console.error('Token validation error:', err.message);
    res.status(401).json({ msg: 'Token is not valid' });
  }
};

// Role-based authorization middleware factory
exports.authorize = function(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ msg: 'Authorization denied' });
    }
    
    // Check if user's role is included in the allowed roles
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        msg: 'You do not have permission to access this resource' 
      });
    }
    
    next();
  };
};

// Permission-based authorization middleware
exports.checkPermission = function(permission) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ msg: 'Authorization denied' });
    }
    
    // If full user model is not attached, fetch it
    if (!req.userModel) {
      try {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
          return res.status(404).json({ msg: 'User not found' });
        }
        req.userModel = user;
      } catch (err) {
        console.error('Error fetching user data:', err.message);
        return res.status(500).json({ msg: 'Server error' });
      }
    }
    
    // Check if user has the required permission
    if (!req.userModel.hasPermission(permission)) {
      return res.status(403).json({ 
        msg: `You do not have the '${permission}' permission required to access this resource` 
      });
    }
    
    next();
  };
};

// Camera access middleware
exports.checkCameraAccess = function(accessLevel = 'view') {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ msg: 'Authorization denied' });
    }
    
    const cameraId = req.params.cameraId || req.params.id || req.body.cameraId;
    
    if (!cameraId) {
      return res.status(400).json({ msg: 'Camera ID is required' });
    }
    
    // Admin has access to all cameras
    if (req.user.role === 'admin') {
      return next();
    }
    
    // If full user model is not attached, fetch it
    if (!req.userModel) {
      try {
        const user = await User.findById(req.user.id)
          .select('-password')
          .populate('cameraAssignments.camera', '_id');
        
        if (!user) {
          return res.status(404).json({ msg: 'User not found' });
        }
        req.userModel = user;
      } catch (err) {
        console.error('Error fetching user data:', err.message);
        return res.status(500).json({ msg: 'Server error' });
      }
    }
    
    // Check if user has access to the camera
    const hasAccess = req.userModel.cameraAssignments.some(ca => {
      return ca.camera.toString() === cameraId && 
        (accessLevel === 'view' || 
         (accessLevel === 'manage' && ['manage', 'admin'].includes(ca.accessLevel)) ||
         (accessLevel === 'admin' && ca.accessLevel === 'admin'));
    });
    
    // Also check if camera is in user's responsible areas (for security officers and gatekeepers)
    const isInResponsibleArea = req.userModel.responsibleAreas && 
      req.userModel.responsibleAreas.some(area => {
        return area.cameras && area.cameras.some(camera => camera.toString() === cameraId);
      });
    
    if (!hasAccess && !isInResponsibleArea) {
      return res.status(403).json({ 
        msg: 'You do not have access to this camera' 
      });
    }
    
    next();
  };
}; 