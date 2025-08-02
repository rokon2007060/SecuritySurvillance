const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'],
    default: 'viewer'
  },
  firstName: {
    type: String,
    trim: true
  },
  lastName: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  requirePasswordChange: {
    type: Boolean,
    default: false
  },
  notifications: {
    email: {
      type: Boolean,
      default: true
    },
    sms: {
      type: Boolean,
      default: false
    },
    push: {
      type: Boolean,
      default: true
    }
  },
  preferences: {
    language: {
      type: String,
      default: 'en'
    },
    timezone: {
      type: String,
      default: 'UTC'
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system'
    },
    alertMinSeverity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false
    },
    notificationDelay: {
      type: Number, // Seconds to wait before sending notifications (useful for reducing false positives)
      default: 0
    }
  },
  cameraAssignments: [{
    camera: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camera'
    },
    accessLevel: {
      type: String,
      enum: ['view', 'manage', 'admin'],
      default: 'view'
    },
    // Zone-specific assignments
    zones: [{
      type: mongoose.Schema.Types.ObjectId
    }]
  }],
  // For Security Officers and Gatekeepers - which areas they're responsible for
  responsibleAreas: [{
    name: String,
    description: String,
    cameras: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Camera'
    }]
  }],
  // For escalation chain
  escalationLevel: {
    type: Number,
    default: 1,
    min: 1,
    max: 3
  },
  // Security officers and gatekeepers can be assigned to shifts
  shifts: [{
    day: Number, // 0-6 for Sunday-Saturday
    startTime: String, // HH:MM format
    endTime: String    // HH:MM format
  }],
  // For two-factor authentication
  twoFactor: {
    enabled: {
      type: Boolean,
      default: false
    },
    secret: String,
    backupCodes: [String]
  },
  // Recent login activity for security monitoring
  loginHistory: [{
    timestamp: Date,
    ip: String,
    device: String,
    location: String,
    successful: Boolean
  }],
  lastLogin: {
    type: Date
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Update the updatedAt field before saving
userSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Method to compare passwords
userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    console.error('Error comparing passwords:', error);
    return false;
  }
};

// Indexes for faster queries
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
userSchema.index({ 'cameraAssignments.camera': 1 });
userSchema.index({ 'responsibleAreas.cameras': 1 });

// Method to check if user has specific permission
userSchema.methods.hasPermission = function(permission) {
  const adminPermissions = [
    'manage_users', 'manage_cameras', 'manage_zones', 
    'manage_alerts', 'manage_settings', 'view_all_cameras',
    'view_analytics', 'acknowledge_alerts', 'export_data',
    'manage_ptz', 'trigger_emergency'
  ];
  
  const securityOfficerPermissions = [
    'view_assigned_cameras', 'acknowledge_alerts', 
    'view_limited_analytics', 'manage_assigned_zones',
    'control_assigned_ptz'
  ];
  
  const gatekeeperPermissions = [
    'view_gate_cameras', 'acknowledge_gate_alerts',
    'control_gate_ptz'
  ];
  
  const operatorPermissions = [
    'view_assigned_cameras', 'acknowledge_alerts'
  ];
  
  const viewerPermissions = [
    'view_assigned_cameras'
  ];
  
  if (this.role === 'admin' && adminPermissions.includes(permission)) {
    return true;
  }
  
  if (this.role === 'security_officer' && securityOfficerPermissions.includes(permission)) {
    return true;
  }
  
  if (this.role === 'gatekeeper' && gatekeeperPermissions.includes(permission)) {
    return true;
  }
  
  if (this.role === 'operator' && operatorPermissions.includes(permission)) {
    return true;
  }
  
  if (this.role === 'viewer' && viewerPermissions.includes(permission)) {
    return true;
  }
  
  return false;
};

// Method to get assigned cameras
userSchema.methods.getAssignedCameras = async function() {
  console.log(`Getting assigned cameras for user ${this._id}, role: ${this.role}`);
  
  // Admin can access all cameras
  if (this.role === 'admin') {
    console.log('User is admin, returning all cameras');
    const Camera = mongoose.model('Camera');
    return Camera.find({ status: { $in: ['active','inactive'] } });
  }
  
  // For other roles, get specifically assigned cameras
  if (!this.cameraAssignments || this.cameraAssignments.length === 0) {
    console.log('No direct camera assignments found');
    
    // Check responsible areas if no direct camera assignments
    if (this.responsibleAreas && this.responsibleAreas.length > 0) {
      console.log('Checking cameras in responsible areas');
      const cameraIds = new Set();
      
      this.responsibleAreas.forEach(area => {
        if (area.cameras && area.cameras.length > 0) {
          area.cameras.forEach(cameraId => cameraIds.add(cameraId.toString()));
        }
      });
      
      if (cameraIds.size > 0) {
        console.log(`Found ${cameraIds.size} cameras in responsible areas`);
        const Camera = mongoose.model('Camera');
        return Camera.find({ 
          _id: { $in: Array.from(cameraIds) },
          status: { $in: ['active','inactive'] }
        });
      }
    }
    
    console.log('No cameras found in assignments or responsible areas');
    return [];
  }
  
  console.log(`Found ${this.cameraAssignments.length} direct camera assignments`);
  // Fix: Properly extract camera ObjectIds and convert to strings if needed
  const cameraIds = this.cameraAssignments.map(ca => {
    // Handle both ObjectId and string cases
    if (ca.camera) {
      return ca.camera instanceof mongoose.Types.ObjectId ? ca.camera : ca.camera.toString();
    }
    return null;
  }).filter(id => id !== null);

  console.log('Camera IDs:', cameraIds);
  
  if (cameraIds.length === 0) {
    console.log('No valid camera IDs found in assignments');
    return [];
  }
  
  const Camera = mongoose.model('Camera');
  // FIXED: Include both 'active' and 'inactive' cameras for assigned users
  const cameras = await Camera.find({ 
    _id: { $in: cameraIds },
    status: { $in: ['active', 'inactive'] }  // ← Changed from just 'active' to include 'inactive'
  });
  
  console.log(`Retrieved ${cameras.length} cameras (active and inactive)`);
  return cameras;
};

// Method to check if user has access to a specific camera
userSchema.methods.hasCameraAccess = async function(cameraId, accessLevel = 'view') {
  // Admin has access to all cameras
  if (this.role === 'admin') {
    return true;
  }
  
  // Convert cameraId to string for comparison
  const cameraIdStr = cameraId.toString();
  
  // Check direct camera assignments
  if (this.cameraAssignments && this.cameraAssignments.length > 0) {
    for (const assignment of this.cameraAssignments) {
      const assignedCameraId = assignment.camera instanceof mongoose.Types.ObjectId 
        ? assignment.camera.toString() 
        : assignment.camera.toString();
      
      if (assignedCameraId === cameraIdStr) {
        // Check access level
        const userAccessLevel = assignment.accessLevel || 'view';
        
        // Define access level hierarchy
        const accessLevels = {
          'view': 1,
          'control': 2,
          'admin': 3
        };
        
        const requiredLevel = accessLevels[accessLevel] || 1;
        const userLevel = accessLevels[userAccessLevel] || 1;
        
        return userLevel >= requiredLevel;
      }
    }
  }
  
  // Check responsible areas
  if (this.responsibleAreas && this.responsibleAreas.length > 0) {
    for (const area of this.responsibleAreas) {
      if (area.cameras && area.cameras.length > 0) {
        for (const areaCameraId of area.cameras) {
          const areaCameraIdStr = areaCameraId instanceof mongoose.Types.ObjectId 
            ? areaCameraId.toString() 
            : areaCameraId.toString();
          
          if (areaCameraIdStr === cameraIdStr) {
            // For responsible areas, assume view access
            return accessLevel === 'view';
          }
        }
      }
    }
  }
  
  return false;
};

// Method to get user's assigned anomalies
userSchema.methods.getAssignedAnomalies = async function() {
  const Anomaly = mongoose.model('Anomaly');
  
  // If user is admin, get all unresolved anomalies
  if (this.role === 'admin') {
    return Anomaly.find({ status: { $ne: 'resolved' } })
      .sort({ 'timestamp': -1 })
      .populate('cameraId', 'name location');
  }
  
  // For gatekeeper, only get anomalies for gate cameras
  if (this.role === 'gatekeeper') {
    const assignedCameras = await this.getAssignedCameras();
    const cameraIds = assignedCameras.map(c => c._id);
    
    return Anomaly.find({ 
      cameraId: { $in: cameraIds },
      status: { $ne: 'resolved' }
    })
    .sort({ 'timestamp': -1 })
    .populate('cameraId', 'name location');
  }
  
  // For security officers and other roles, get anomalies based on assigned cameras
  const assignedCameras = await this.getAssignedCameras();
  const cameraIds = assignedCameras.map(c => c._id);
  
  return Anomaly.find({ 
    cameraId: { $in: cameraIds },
    status: { $ne: 'resolved' }
  })
  .sort({ 'timestamp': -1 })
  .populate('cameraId', 'name location');
};

module.exports = mongoose.model('User', userSchema); 