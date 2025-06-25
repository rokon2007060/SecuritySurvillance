const express = require('express');
const router = express.Router();
const Setting = require('../models/Setting');
const ActivityLogger = require('../services/activity_logger');
const auth = require('../middleware/auth');
const roleAuth = require('../middleware/roleAuth');

// Apply authentication to all routes
router.use(auth);

/**
 * @route   GET /api/settings
 * @desc    Get all settings (admin gets all, others get public ones)
 * @access  Private
 */
router.get('/', async (req, res) => {
  try {
    // Determine if user should see all settings or only public ones
    const isAdmin = req.user.role === 'admin';
    const publicOnly = !isAdmin;
    
    // Build query
    const query = publicOnly ? { isPublic: true } : {};
    
    // Get settings
    const settings = await Setting.find(query);
    
    res.json({
      success: true,
      data: settings
    });
    
    // Log activity for admin users
    if (isAdmin) {
      ActivityLogger.log({
        userId: req.user.id,
        username: req.user.username,
        action: 'view',
        resourceType: 'settings',
        description: 'Viewed system settings',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }).catch(err => console.error('Error logging activity:', err));
    }
  } catch (err) {
    console.error('Error fetching settings:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/settings/category/:category
 * @desc    Get settings by category
 * @access  Private
 */
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    
    // Verify category is valid
    const validCategories = [
      'general', 'security', 'notification', 'camera', 
      'detection', 'storage', 'api', 'appearance', 
      'analytics', 'ml'
    ];
    
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category'
      });
    }
    
    // Determine if user should see all settings or only public ones
    const isAdmin = req.user.role === 'admin';
    const publicOnly = !isAdmin;
    
    // Get settings by category
    const settings = await Setting.getByCategory(category, publicOnly);
    
    res.json({
      success: true,
      data: settings
    });
  } catch (err) {
    console.error('Error fetching settings by category:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/settings/key/:key
 * @desc    Get a setting by key
 * @access  Private
 */
router.get('/key/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const setting = await Setting.findOne({ key });
    
    if (!setting) {
      return res.status(404).json({
        success: false,
        message: 'Setting not found'
      });
    }
    
    // Non-admins can only view public settings
    if (req.user.role !== 'admin' && !setting.isPublic) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    res.json({
      success: true,
      data: setting
    });
  } catch (err) {
    console.error('Error fetching setting:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   PUT /api/settings/key/:key
 * @desc    Update a setting by key
 * @access  Private (Admin only)
 */
router.put('/key/:key', roleAuth('admin'), async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    
    if (value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Setting value is required'
      });
    }
    
    // Find the setting
    const setting = await Setting.findOne({ key });
    
    if (!setting) {
      return res.status(404).json({
        success: false,
        message: 'Setting not found'
      });
    }
    
    // Check if setting is read-only
    if (setting.isReadOnly) {
      return res.status(400).json({
        success: false,
        message: 'Setting is read-only'
      });
    }
    
    // Update setting
    setting.value = value;
    setting.lastModifiedBy = req.user.id;
    setting.lastModifiedAt = Date.now();
    
    await setting.save();
    
    // Log activity
    ActivityLogger.log({
      userId: req.user.id,
      username: req.user.username,
      action: 'update',
      resourceType: 'settings',
      resourceId: setting._id,
      resourceName: setting.key,
      description: `Updated setting: ${setting.key}`,
      details: { 
        oldValue: setting.value, 
        newValue: value,
        category: setting.category
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(err => console.error('Error logging activity:', err));
    
    res.json({
      success: true,
      data: setting,
      message: 'Setting updated successfully'
    });
  } catch (err) {
    console.error('Error updating setting:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   PUT /api/settings/bulk
 * @desc    Update multiple settings at once
 * @access  Private (Admin only)
 */
router.put('/bulk', roleAuth('admin'), async (req, res) => {
  try {
    const { settings } = req.body;
    
    if (!settings || !Array.isArray(settings)) {
      return res.status(400).json({
        success: false,
        message: 'Settings array is required'
      });
    }
    
    const results = [];
    const errors = [];
    
    // Update each setting
    for (const item of settings) {
      try {
        if (!item.key || item.value === undefined) {
          errors.push({
            key: item.key || 'unknown',
            error: 'Key and value are required'
          });
          continue;
        }
        
        // Find the setting
        const setting = await Setting.findOne({ key: item.key });
        
        if (!setting) {
          errors.push({
            key: item.key,
            error: 'Setting not found'
          });
          continue;
        }
        
        // Skip read-only settings
        if (setting.isReadOnly) {
          errors.push({
            key: item.key,
            error: 'Setting is read-only'
          });
          continue;
        }
        
        // Update setting
        const oldValue = setting.value;
        setting.value = item.value;
        setting.lastModifiedBy = req.user.id;
        setting.lastModifiedAt = Date.now();
        
        await setting.save();
        
        // Add to results
        results.push({
          key: setting.key,
          value: setting.value,
          category: setting.category
        });
        
        // Log activity
        ActivityLogger.log({
          userId: req.user.id,
          username: req.user.username,
          action: 'update',
          resourceType: 'settings',
          resourceId: setting._id,
          resourceName: setting.key,
          description: `Updated setting: ${setting.key}`,
          details: { 
            oldValue, 
            newValue: setting.value,
            category: setting.category
          },
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        }).catch(err => console.error('Error logging activity:', err));
      } catch (error) {
        errors.push({
          key: item.key || 'unknown',
          error: error.message
        });
      }
    }
    
    res.json({
      success: true,
      data: {
        updated: results,
        errors
      },
      message: `Updated ${results.length} settings with ${errors.length} errors`
    });
  } catch (err) {
    console.error('Error updating settings:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   POST /api/settings
 * @desc    Create a new setting
 * @access  Private (Admin only)
 */
router.post('/', roleAuth('admin'), async (req, res) => {
  try {
    const {
      key,
      value,
      category,
      dataType,
      description,
      isPublic,
      isReadOnly,
      validationRules
    } = req.body;
    
    // Validate required fields
    if (!key || value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Key and value are required'
      });
    }
    
    // Check if setting already exists
    let setting = await Setting.findOne({ key });
    
    if (setting) {
      return res.status(400).json({
        success: false,
        message: 'Setting with this key already exists'
      });
    }
    
    // Create new setting
    setting = new Setting({
      key,
      value,
      category: category || 'general',
      dataType: dataType || 'string',
      description: description || '',
      isPublic: isPublic || false,
      isReadOnly: isReadOnly || false,
      validationRules: validationRules || null,
      lastModifiedBy: req.user.id,
      lastModifiedAt: Date.now(),
      createdAt: Date.now()
    });
    
    await setting.save();
    
    // Log activity
    ActivityLogger.log({
      userId: req.user.id,
      username: req.user.username,
      action: 'create',
      resourceType: 'settings',
      resourceId: setting._id,
      resourceName: setting.key,
      description: `Created new setting: ${setting.key}`,
      details: { 
        value: setting.value,
        category: setting.category,
        dataType: setting.dataType
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(err => console.error('Error logging activity:', err));
    
    res.status(201).json({
      success: true,
      data: setting,
      message: 'Setting created successfully'
    });
  } catch (err) {
    console.error('Error creating setting:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   DELETE /api/settings/:id
 * @desc    Delete a setting
 * @access  Private (Admin only)
 */
router.delete('/:id', roleAuth('admin'), async (req, res) => {
  try {
    const setting = await Setting.findById(req.params.id);
    
    if (!setting) {
      return res.status(404).json({
        success: false,
        message: 'Setting not found'
      });
    }
    
    // Don't allow deleting read-only settings
    if (setting.isReadOnly) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete read-only setting'
      });
    }
    
    // Store setting info before deletion for logging
    const settingInfo = {
      key: setting.key,
      category: setting.category,
      value: setting.value
    };
    
    await Setting.findByIdAndDelete(req.params.id);
    
    // Log activity
    ActivityLogger.log({
      userId: req.user.id,
      username: req.user.username,
      action: 'delete',
      resourceType: 'settings',
      resourceName: settingInfo.key,
      description: `Deleted setting: ${settingInfo.key}`,
      details: settingInfo,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(err => console.error('Error logging activity:', err));
    
    res.json({
      success: true,
      message: 'Setting deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting setting:', err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Setting not found' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

/**
 * @route   GET /api/settings/seed
 * @desc    Seed default settings
 * @access  Private (Admin only)
 */
router.get('/seed', roleAuth('admin'), async (req, res) => {
  try {
    await Setting.seedDefaultSettings();
    
    // Log activity
    ActivityLogger.log({
      userId: req.user.id,
      username: req.user.username,
      action: 'update',
      resourceType: 'settings',
      description: 'Seeded default system settings',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    }).catch(err => console.error('Error logging activity:', err));
    
    res.json({
      success: true,
      message: 'Default settings seeded successfully'
    });
  } catch (err) {
    console.error('Error seeding settings:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;