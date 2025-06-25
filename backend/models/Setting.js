const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  value: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  category: {
    type: String,
    enum: [
      'general',
      'security',
      'notification',
      'camera',
      'detection',
      'storage',
      'api',
      'appearance',
      'analytics',
      'ml'
    ],
    default: 'general'
  },
  dataType: {
    type: String,
    enum: ['string', 'number', 'boolean', 'json', 'array'],
    default: 'string'
  },
  description: {
    type: String,
    trim: true
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  isReadOnly: {
    type: Boolean,
    default: false
  },
  validationRules: {
    type: Object,
    default: null
  },
  lastModifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  lastModifiedAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Pre-save middleware to convert value to the correct type
settingSchema.pre('save', function(next) {
  const setting = this;
  
  // Convert value based on dataType
  if (setting.isModified('value') || setting.isModified('dataType')) {
    try {
      switch (setting.dataType) {
        case 'string':
          setting.value = String(setting.value);
          break;
        case 'number':
          setting.value = Number(setting.value);
          if (isNaN(setting.value)) {
            throw new Error('Invalid number value');
          }
          break;
        case 'boolean':
          if (typeof setting.value === 'string') {
            setting.value = setting.value.toLowerCase() === 'true';
          } else {
            setting.value = Boolean(setting.value);
          }
          break;
        case 'json':
          // If already an object, keep it
          if (typeof setting.value === 'string') {
            setting.value = JSON.parse(setting.value);
          }
          break;
        case 'array':
          // Ensure value is an array
          if (!Array.isArray(setting.value)) {
            setting.value = [setting.value];
          }
          break;
      }
    } catch (error) {
      return next(error);
    }
  }
  
  // Update lastModifiedAt
  setting.lastModifiedAt = Date.now();
  
  next();
});

// Create index for faster searches
settingSchema.index({ key: 1 });
settingSchema.index({ category: 1 });
settingSchema.index({ isPublic: 1 });

/**
 * Static method to get a setting by key
 * @param {String} key - The setting key
 * @returns {Promise<Object>} - The setting value
 */
settingSchema.statics.getValueByKey = async function(key) {
  const setting = await this.findOne({ key });
  return setting ? setting.value : null;
};

/**
 * Static method to set a setting value by key
 * @param {String} key - The setting key
 * @param {*} value - The setting value
 * @param {String} userId - ID of the user making the change
 * @returns {Promise<Object>} - The updated setting
 */
settingSchema.statics.setValueByKey = async function(key, value, userId) {
  const setting = await this.findOne({ key });
  
  if (!setting) {
    throw new Error(`Setting with key ${key} not found`);
  }
  
  if (setting.isReadOnly) {
    throw new Error(`Setting ${key} is read-only`);
  }
  
  setting.value = value;
  setting.lastModifiedBy = userId;
  setting.lastModifiedAt = Date.now();
  
  await setting.save();
  return setting;
};

/**
 * Static method to get all settings by category
 * @param {String} category - The setting category
 * @param {Boolean} publicOnly - Whether to return only public settings
 * @returns {Promise<Array>} - Array of settings
 */
settingSchema.statics.getByCategory = async function(category, publicOnly = false) {
  const query = { category };
  
  if (publicOnly) {
    query.isPublic = true;
  }
  
  return this.find(query);
};

/**
 * Static method to seed default settings
 */
settingSchema.statics.seedDefaultSettings = async function() {
  const defaultSettings = [
    {
      key: 'system.name',
      value: 'Campus Security Surveillance',
      category: 'general',
      dataType: 'string',
      description: 'System name displayed in UI and reports',
      isPublic: true
    },
    {
      key: 'system.version',
      value: '1.0.0',
      category: 'general',
      dataType: 'string',
      description: 'Current system version',
      isPublic: true,
      isReadOnly: true
    },
    {
      key: 'security.passwordPolicy',
      value: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: true
      },
      category: 'security',
      dataType: 'json',
      description: 'Password policy requirements'
    },
    {
      key: 'security.sessionTimeout',
      value: 3600, // 1 hour in seconds
      category: 'security',
      dataType: 'number',
      description: 'Session timeout in seconds'
    },
    {
      key: 'security.maxLoginAttempts',
      value: 5,
      category: 'security',
      dataType: 'number',
      description: 'Maximum number of failed login attempts before lockout'
    },
    {
      key: 'notification.email.enabled',
      value: true,
      category: 'notification',
      dataType: 'boolean',
      description: 'Enable email notifications'
    },
    {
      key: 'notification.sms.enabled',
      value: false,
      category: 'notification',
      dataType: 'boolean',
      description: 'Enable SMS notifications'
    },
    {
      key: 'notification.push.enabled',
      value: true,
      category: 'notification',
      dataType: 'boolean',
      description: 'Enable push notifications'
    },
    {
      key: 'notification.escalationDelaySeconds',
      value: 300, // 5 minutes
      category: 'notification',
      dataType: 'number',
      description: 'Delay before escalating unacknowledged alerts (seconds)'
    },
    {
      key: 'detection.violence.threshold',
      value: 0.6,
      category: 'detection',
      dataType: 'number',
      description: 'Confidence threshold for violence detection (0-1)'
    },
    {
      key: 'detection.trespass.threshold',
      value: 0.7,
      category: 'detection',
      dataType: 'number',
      description: 'Confidence threshold for trespassing detection (0-1)'
    },
    {
      key: 'detection.loitering.threshold',
      value: 0.65,
      category: 'detection',
      dataType: 'number',
      description: 'Confidence threshold for loitering detection (0-1)'
    },
    {
      key: 'detection.weapon.threshold',
      value: 0.75,
      category: 'detection',
      dataType: 'number',
      description: 'Confidence threshold for weapon detection (0-1)'
    },
    {
      key: 'storage.videoRetentionDays',
      value: 30,
      category: 'storage',
      dataType: 'number',
      description: 'Number of days to retain recorded video'
    },
    {
      key: 'storage.anomalyRetentionDays',
      value: 90,
      category: 'storage',
      dataType: 'number',
      description: 'Number of days to retain anomaly records'
    },
    {
      key: 'ml.model.version',
      value: '1.0.0',
      category: 'ml',
      dataType: 'string',
      description: 'Current ML model version',
      isReadOnly: true
    },
    {
      key: 'ml.processingMode',
      value: 'standard', // standard, high-performance, balanced
      category: 'ml',
      dataType: 'string',
      description: 'ML processing mode'
    }
  ];
  
  // Bulk upsert settings
  const operations = defaultSettings.map(setting => ({
    updateOne: {
      filter: { key: setting.key },
      update: { $setOnInsert: setting },
      upsert: true
    }
  }));
  
  await this.bulkWrite(operations);
};

module.exports = mongoose.model('Setting', settingSchema); 