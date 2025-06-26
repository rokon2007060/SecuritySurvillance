/**
 * Role-based Authorization Middleware
 * 
 * This middleware checks if the authenticated user has the required role(s)
 * to access specific endpoints.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Role-based authorization middleware factory
 * @param {string|Array} allowedRoles - Single role or array of roles allowed to access the endpoint
 * @returns {Function} Middleware function
 */
const roleAuth = (allowedRoles) => {
  return async (req, res, next) => {
    try {
      // Get token from header
      const token = req.header('x-auth-token');

      // Check if no token
      if (!token) {
        return res.status(401).json({ 
          success: false,
          msg: 'No token, authorization denied' 
        });
      }

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      
      // Get user from database to ensure fresh role data
      const user = await User.findById(decoded.user.id).select('-password');
      
      if (!user) {
        return res.status(404).json({ 
          success: false,
          msg: 'User not found' 
        });
      }

      // Check if user account is active
      if (user.status !== 'active') {
        return res.status(403).json({ 
          success: false,
          msg: 'Account is inactive or suspended' 
        });
      }

      // Normalize allowedRoles to array
      const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
      
      // Check if user's role is in the allowed roles
      if (!rolesArray.includes(user.role)) {
        return res.status(403).json({ 
          success: false,
          msg: `Access denied. Required role(s): ${rolesArray.join(', ')}. Your role: ${user.role}` 
        });
      }

      // Add user info to request
      req.user = decoded.user;
      req.userModel = user;
      
      next();
    } catch (err) {
      console.error('Role authorization error:', err.message);
      
      if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ 
          success: false,
          msg: 'Token is not valid' 
        });
      }
      
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          success: false,
          msg: 'Token has expired' 
        });
      }
      
      res.status(500).json({ 
        success: false,
        msg: 'Server error during authorization' 
      });
    }
  };
};

/**
 * Camera access authorization middleware
 * Checks if user has access to specific camera based on assignments and roles
 * @param {string} accessLevel - 'view', 'manage', or 'admin'
 * @returns {Function} Middleware function
 */
const cameraAccess = (accessLevel = 'view') => {
  return async (req, res, next) => {
    try {
      const cameraId = req.params.cameraId || req.params.id || req.body.cameraId;
      
      if (!cameraId) {
        return res.status(400).json({ 
          success: false,
          msg: 'Camera ID is required' 
        });
      }

      // Admin has access to all cameras
      if (req.userModel && req.userModel.role === 'admin') {
        return next();
      }

      // If user model is not attached, get it
      if (!req.userModel) {
        const user = await User.findById(req.user.id)
          .select('-password')
          .populate('cameraAssignments.camera', '_id name location');
        
        if (!user) {
          return res.status(404).json({ 
            success: false,
            msg: 'User not found' 
          });
        }
        req.userModel = user;
      }

      // Check camera assignments
      const hasDirectAccess = req.userModel.cameraAssignments.some(ca => {
        const cameraMatch = ca.camera && (
          ca.camera._id.toString() === cameraId || 
          ca.camera.toString() === cameraId
        );
        
        if (!cameraMatch) return false;
        
        // Check access level
        switch (accessLevel) {
          case 'view':
            return ['view', 'manage', 'admin'].includes(ca.accessLevel);
          case 'manage':
            return ['manage', 'admin'].includes(ca.accessLevel);
          case 'admin':
            return ca.accessLevel === 'admin';
          default:
            return false;
        }
      });

      // Check if camera is in user's responsible areas
      const isInResponsibleArea = req.userModel.responsibleAreas && 
        req.userModel.responsibleAreas.some(area => {
          return area.cameras && area.cameras.some(camera => 
            camera.toString() === cameraId
          );
        });

      if (!hasDirectAccess && !isInResponsibleArea) {
        return res.status(403).json({ 
          success: false,
          msg: `You do not have ${accessLevel} access to this camera` 
        });
      }

      next();
    } catch (err) {
      console.error('Camera access authorization error:', err.message);
      res.status(500).json({ 
        success: false,
        msg: 'Server error during camera access check' 
      });
    }
  };
};

/**
 * Permission-based authorization middleware
 * For future expansion with granular permissions
 * @param {string} permission - Permission name
 * @returns {Function} Middleware function
 */
const hasPermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.userModel) {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
          return res.status(404).json({ 
            success: false,
            msg: 'User not found' 
          });
        }
        req.userModel = user;
      }

      // Define role-based permissions
      const rolePermissions = {
        admin: ['*'], // Admin has all permissions
        security_officer: [
          'cameras.view',
          'cameras.record',
          'cameras.control_ptz',
          'anomalies.acknowledge',
          'anomalies.escalate'
        ],
        operator: [
          'cameras.view',
          'cameras.record',
          'cameras.control_ptz',
          'anomalies.acknowledge'
        ],
        gatekeeper: [
          'cameras.view',
          'cameras.record',
          'cameras.control_ptz',
          'access.manage'
        ],
        viewer: [
          'cameras.view'
        ]
      };

      const userPermissions = rolePermissions[req.userModel.role] || [];
      
      // Check if user has permission (admin has all permissions)
      const hasAccess = userPermissions.includes('*') || userPermissions.includes(permission);
      
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false,
          msg: `Permission denied: ${permission}` 
        });
      }

      next();
    } catch (err) {
      console.error('Permission check error:', err.message);
      res.status(500).json({ 
        success: false,
        msg: 'Server error during permission check' 
      });
    }
  };
};

module.exports = roleAuth;
module.exports.cameraAccess = cameraAccess;
module.exports.hasPermission = hasPermission; 