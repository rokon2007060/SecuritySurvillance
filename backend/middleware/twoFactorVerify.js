/**
 * Two-Factor Authentication Verification Middleware
 * 
 * This middleware verifies that a user has completed the 2FA process
 * before allowing access to protected routes.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const twoFactorAuth = require('../services/twoFactorAuth');

module.exports = async (req, res, next) => {
  try {
    // Get token from header
    const token = req.header('x-auth-token');

    // Check if token exists
    if (!token) {
      return res.status(401).json({ 
        msg: 'No authentication token, authorization denied' 
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if token has 2FA verification flag
    if (!decoded.twoFactorVerified) {
      // Verify if the user requires 2FA
      const user = await User.findById(decoded.user.id);
      
      if (!user) {
        return res.status(400).json({ msg: 'User not found' });
      }
      
      // Check if this user requires 2FA
      if (twoFactorAuth.requires2FA(user)) {
        return res.status(403).json({ 
          msg: 'Two-factor authentication required',
          requires2FA: true
        });
      }
    }
    
    // User has completed 2FA or doesn't require it
    req.user = decoded.user;
    next();
  } catch (err) {
    console.error('Error in 2FA verification middleware:', err.message);
    res.status(401).json({ msg: 'Token is not valid' });
  }
}; 