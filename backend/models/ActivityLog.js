const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  username: {
    type: String,
    required: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'login', 
      'logout', 
      'create', 
      'update', 
      'delete', 
      'view', 
      'download', 
      'export',
      'acknowledge_alert',
      'reset_password',
      'change_settings',
      'assign_camera',
      'trigger_emergency',
      'api_access',
      'failed_login'
    ]
  },
  resourceType: {
    type: String,
    required: true,
    enum: [
      'user', 
      'camera', 
      'zone', 
      'alert', 
      'anomaly', 
      'notification',
      'report',
      'system',
      'settings',
      'model'
    ]
  },
  resourceId: {
    type: mongoose.Schema.Types.ObjectId
  },
  resourceName: {
    type: String
  },
  description: {
    type: String
  },
  details: {
    type: Object
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  status: {
    type: String,
    enum: ['success', 'failure', 'warning'],
    default: 'success'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

// Create indexes for faster queries
activityLogSchema.index({ user: 1 });
activityLogSchema.index({ action: 1 });
activityLogSchema.index({ resourceType: 1 });
activityLogSchema.index({ resourceId: 1 });
activityLogSchema.index({ timestamp: 1 });
activityLogSchema.index({ status: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema); 