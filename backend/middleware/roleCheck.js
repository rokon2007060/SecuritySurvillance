/**
 * Middleware to check if the user has the required role
 * @param {string|string[]} roles - The required role(s) to access the route
 * @returns {Function} Express middleware function
 */
const roleCheck = (roles) => (req, res, next) => {
  // Make sure the user property exists (auth middleware should have set it)
  if (!req.user) {
    return res.status(401).json({ msg: 'Authentication required' });
  }
  
  // Convert single role to array for consistent handling
  const requiredRoles = Array.isArray(roles) ? roles : [roles];
  
  // Check if user's role is in the required roles list
  if (!requiredRoles.includes(req.user.role)) {
    return res.status(403).json({ 
      msg: 'Access denied. Insufficient permissions.',
      requiredRole: requiredRoles,
      userRole: req.user.role
    });
  }
  
  // User has the required role, proceed
  next();
};

module.exports = roleCheck; 