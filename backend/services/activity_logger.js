const ActivityLog = require('../models/ActivityLog');

/**
 * Service for logging user activities in the system
 */
class ActivityLogger {
  /**
   * Log an activity
   * @param {Object} activity - The activity to log
   * @param {String} activity.username - Username performing the action (required)
   * @param {String} activity.userId - User ID performing the action
   * @param {String} activity.action - Action performed (required)
   * @param {String} activity.resourceType - Type of resource acted upon (required)
   * @param {String} activity.resourceId - ID of resource acted upon
   * @param {String} activity.resourceName - Name of resource acted upon
   * @param {String} activity.description - Description of the activity
   * @param {Object} activity.details - Additional details about the activity
   * @param {String} activity.ipAddress - IP address of the user
   * @param {String} activity.userAgent - User agent of the user
   * @param {String} activity.status - Status of the activity (success, failure, warning)
   * @returns {Promise<Object>} The created activity log
   */
  static async log(activity) {
    try {
      // Validate required fields
      if (!activity.username || !activity.action || !activity.resourceType) {
        console.error('ActivityLogger: Missing required fields', activity);
        throw new Error('Missing required fields for activity log');
      }

      // Create activity log
      const log = new ActivityLog({
        user: activity.userId,
        username: activity.username,
        action: activity.action,
        resourceType: activity.resourceType,
        resourceId: activity.resourceId,
        resourceName: activity.resourceName,
        description: activity.description,
        details: activity.details,
        ipAddress: activity.ipAddress,
        userAgent: activity.userAgent,
        status: activity.status || 'success',
        timestamp: new Date()
      });

      // Save log
      await log.save();
      return log;
    } catch (error) {
      console.error('Error logging activity:', error);
      // Even if logging fails, we don't want to crash the application
      return null;
    }
  }

  /**
   * Middleware for logging API requests
   * @param {Boolean} options.excludeBody - Whether to exclude request body from logs
   * @param {Boolean} options.excludeQuery - Whether to exclude query params from logs
   * @param {Array} options.excludePaths - Paths to exclude from logging
   * @returns {Function} Express middleware
   */
  static createApiLogger(options = {}) {
    const { excludeBody = false, excludeQuery = false, excludePaths = [] } = options;

    return async (req, res, next) => {
      // Skip excluded paths
      if (excludePaths.some(path => req.path.includes(path))) {
        return next();
      }

      const startTime = Date.now();
      
      // Store original end function
      const originalEnd = res.end;
      
      // Override end function to log after response is sent
      res.end = function(chunk, encoding) {
        // Restore original end function
        res.end = originalEnd;
        
        // Call original end function
        res.end(chunk, encoding);
        
        // Calculate response time
        const responseTime = Date.now() - startTime;
        
        // Don't log if no user (unauthenticated)
        if (!req.user) return;
        
        // Prepare details
        const details = {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          responseTime
        };

        // Add query params if not excluded
        if (!excludeQuery && Object.keys(req.query).length > 0) {
          details.query = req.query;
        }

        // Add request body if not excluded and not GET request
        if (!excludeBody && req.method !== 'GET' && req.body) {
          // Avoid logging sensitive data like passwords
          const safeCopy = { ...req.body };
          if (safeCopy.password) safeCopy.password = '[REDACTED]';
          if (safeCopy.newPassword) safeCopy.newPassword = '[REDACTED]';
          if (safeCopy.token) safeCopy.token = '[REDACTED]';
          
          details.body = safeCopy;
        }

        // Determine resource type from path
        const pathSegments = req.path.split('/').filter(Boolean);
        let resourceType = 'system';
        
        if (pathSegments[0] === 'api') {
          resourceType = pathSegments[1] || 'system'; 
        }
        
        // Log the API request
        ActivityLogger.log({
          userId: req.user.id,
          username: req.user.username || 'unknown',
          action: 'api_access',
          resourceType,
          description: `${req.method} ${req.path}`,
          details,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          status: res.statusCode >= 400 ? 'failure' : 'success'
        }).catch(err => console.error('Error in API logger:', err));
      };
      
      next();
    };
  }
  
  /**
   * Get activity logs with filtering
   * @param {Object} filters - Filters to apply
   * @param {String} filters.userId - Filter by user ID
   * @param {String} filters.action - Filter by action
   * @param {String} filters.resourceType - Filter by resource type
   * @param {String} filters.resourceId - Filter by resource ID
   * @param {String} filters.status - Filter by status
   * @param {Date} filters.startDate - Filter by start date
   * @param {Date} filters.endDate - Filter by end date
   * @param {Number} limit - Maximum number of logs to return
   * @param {Number} skip - Number of logs to skip (for pagination)
   * @param {String} sortField - Field to sort by
   * @param {Number} sortOrder - Sort order (1 for ascending, -1 for descending)
   * @returns {Promise<Array>} The filtered activity logs
   */
  static async getLogs(filters = {}, limit = 100, skip = 0, sortField = 'timestamp', sortOrder = -1) {
    try {
      // Build query
      const query = {};
      
      if (filters.userId) query.user = filters.userId;
      if (filters.action) query.action = filters.action;
      if (filters.resourceType) query.resourceType = filters.resourceType;
      if (filters.resourceId) query.resourceId = filters.resourceId;
      if (filters.status) query.status = filters.status;
      
      // Date range filter
      if (filters.startDate || filters.endDate) {
        query.timestamp = {};
        if (filters.startDate) query.timestamp.$gte = new Date(filters.startDate);
        if (filters.endDate) query.timestamp.$lte = new Date(filters.endDate);
      }
      
      // Execute query
      const logs = await ActivityLog.find(query)
        .sort({ [sortField]: sortOrder })
        .limit(limit)
        .skip(skip)
        .populate('user', 'username firstName lastName');
      
      // Get total count
      const total = await ActivityLog.countDocuments(query);
      
      return { logs, total };
    } catch (error) {
      console.error('Error getting activity logs:', error);
      throw error;
    }
  }
  
  /**
   * Get activity statistics
   * @param {Date} startDate - Start date for statistics
   * @param {Date} endDate - End date for statistics
   * @returns {Promise<Object>} Activity statistics
   */
  static async getStatistics(startDate, endDate) {
    try {
      const query = {};
      
      // Date range filter
      if (startDate || endDate) {
        query.timestamp = {};
        if (startDate) query.timestamp.$gte = new Date(startDate);
        if (endDate) query.timestamp.$lte = new Date(endDate);
      }
      
      // Get action counts
      const actionCounts = await ActivityLog.aggregate([
        { $match: query },
        { $group: { _id: '$action', count: { $sum: 1 } } }
      ]);
      
      // Get resource type counts
      const resourceCounts = await ActivityLog.aggregate([
        { $match: query },
        { $group: { _id: '$resourceType', count: { $sum: 1 } } }
      ]);
      
      // Get user activity counts
      const userCounts = await ActivityLog.aggregate([
        { $match: query },
        { $group: { _id: '$username', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      // Get status counts
      const statusCounts = await ActivityLog.aggregate([
        { $match: query },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]);
      
      return {
        actions: actionCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        resources: resourceCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        users: userCounts,
        status: statusCounts.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      };
    } catch (error) {
      console.error('Error getting activity statistics:', error);
      throw error;
    }
  }
}

module.exports = ActivityLogger; 