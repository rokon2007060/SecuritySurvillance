const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Role-based authorization middleware
 * @param {Array} roles - Array of allowed roles for the route
 * @returns {Function} Express middleware function
 */
const roleAuth = (roles = []) => {
  // Convert single role to array if string
  if (typeof roles === 'string') {
    roles = [roles];
  }

  return async (req, res, next) => {
    try {
      // Verify user is authenticated
      const token = req.header('x-auth-token');
      if (!token) {
        return res.status(401).json({ msg: 'No token, authorization denied' });
      }
      
      // Verify the token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded.user;
      
      // If no roles are required, just need valid authentication
      if (roles.length === 0) {
        return next();
      }
      
      // Get user from database to check current role
      const user = await User.findById(req.user.id).select('role status');
      
      // Check if user exists
      if (!user) {
        return res.status(404).json({ msg: 'User not found' });
      }
      
      // Check if user is active
      if (user.status !== 'active') {
        return res.status(403).json({ msg: 'Account is not active' });
      }
      
      // Check if user has required role
      if (!roles.includes(user.role)) {
        return res.status(403).json({ msg: 'Access denied: insufficient permissions' });
      }
      
      // User has required role, continue
      next();
    } catch (err) {
      console.error('Role authorization error:', err);
      res.status(401).json({ msg: 'Token is not valid' });
    }
  };
};

module.exports = roleAuth; 