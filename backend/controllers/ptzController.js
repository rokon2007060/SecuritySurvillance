const Camera = require('../models/Camera');
const axios = require('axios');

// Generic PTZ controller that works with different camera types
class PTZController {
  constructor() {
    this.supportedProtocols = ['onvif', 'hikvision', 'dahua', 'axis', 'generic'];
    
    // Cache camera credentials and connections to avoid repeated authentication
    this.cameraConnections = {};
  }

  // Initialize connection to a PTZ camera
  async initializeCamera(cameraId) {
    try {
      // Find camera in database
      const camera = await Camera.findById(cameraId);
      if (!camera) {
        throw new Error(`Camera with ID ${cameraId} not found`);
      }

      // Check if camera is PTZ capable
      if (camera.type !== 'ptz_camera') {
        throw new Error(`Camera ${camera.name} is not a PTZ camera`);
      }

      // Check if PTZ is enabled in settings
      if (!camera.settings.ptz || !camera.settings.ptz.enabled) {
        throw new Error(`PTZ is disabled for camera ${camera.name}`);
      }

      // If we already have a connection, return it
      if (this.cameraConnections[cameraId]) {
        return this.cameraConnections[cameraId];
      }

      // Determine protocol and create appropriate connection
      const protocol = camera.streamConfig.protocol;
      const ipAddress = camera.ipAddress;
      const username = camera.streamConfig.username;
      const password = camera.streamConfig.password;
      const port = camera.streamConfig.port;

      // For development/testing, we'll just save the connection info
      // In real implementation, this would create a proper connection to the camera API
      this.cameraConnections[cameraId] = {
        id: cameraId,
        name: camera.name,
        protocol,
        ipAddress,
        port,
        username,
        lastActivity: new Date(),
        camera
      };

      console.log(`PTZ camera ${camera.name} initialized`);
      return this.cameraConnections[cameraId];
    } catch (error) {
      console.error(`Error initializing PTZ camera: ${error.message}`);
      throw error;
    }
  }

  // Move camera to a specific preset position
  async moveToPreset(cameraId, presetId) {
    try {
      const connection = await this.getOrCreateConnection(cameraId);
      const camera = await Camera.findById(cameraId);
      
      // Find the requested preset
      if (!camera.settings.ptz.presets || camera.settings.ptz.presets.length === 0) {
        throw new Error('No presets defined for this camera');
      }
      
      const preset = camera.settings.ptz.presets.find(p => p._id.toString() === presetId);
      if (!preset) {
        throw new Error(`Preset with ID ${presetId} not found`);
      }
      
      // In a real implementation, this would send the preset command to the camera
      console.log(`Moving camera ${camera.name} to preset ${preset.name}`);
      
      // Mock the API call for development/testing
      return {
        success: true,
        message: `Camera moved to preset ${preset.name}`,
        preset
      };
    } catch (error) {
      console.error(`Error moving to preset: ${error.message}`);
      throw error;
    }
  }

  // Pan-tilt-zoom operation
  async ptz(cameraId, panSpeed, tiltSpeed, zoomSpeed) {
    try {
      const connection = await this.getOrCreateConnection(cameraId);
      
      // Normalize speeds to be between -1 and 1
      panSpeed = Math.max(-1, Math.min(1, panSpeed));
      tiltSpeed = Math.max(-1, Math.min(1, tiltSpeed));
      zoomSpeed = Math.max(-1, Math.min(1, zoomSpeed));
      
      // In a real implementation, this would send PTZ commands to the camera
      console.log(`PTZ operation for camera ${connection.name}: pan=${panSpeed}, tilt=${tiltSpeed}, zoom=${zoomSpeed}`);
      
      // Mock the API call for development/testing
      return {
        success: true,
        message: 'PTZ command sent',
        operation: { panSpeed, tiltSpeed, zoomSpeed }
      };
    } catch (error) {
      console.error(`Error during PTZ operation: ${error.message}`);
      throw error;
    }
  }

  // Move to absolute position (if supported by camera)
  async absoluteMove(cameraId, pan, tilt, zoom) {
    try {
      const connection = await this.getOrCreateConnection(cameraId);
      
      // Normalize positions 
      // Pan: 0-360 degrees
      // Tilt: -90 to 90 degrees
      // Zoom: 1x to max zoom (camera dependent)
      pan = Math.max(0, Math.min(360, pan));
      tilt = Math.max(-90, Math.min(90, tilt));
      zoom = Math.max(1, Math.min(30, zoom)); // Assuming max zoom is 30x
      
      // In a real implementation, this would send absolute positioning commands to the camera
      console.log(`Absolute move for camera ${connection.name}: pan=${pan}°, tilt=${tilt}°, zoom=${zoom}x`);
      
      // Mock the API call for development/testing
      return {
        success: true,
        message: 'Absolute position command sent',
        position: { pan, tilt, zoom }
      };
    } catch (error) {
      console.error(`Error during absolute move: ${error.message}`);
      throw error;
    }
  }

  // Auto-track an anomaly using the bounding box coordinates
  async trackAnomaly(cameraId, boundingBox, frameWidth, frameHeight) {
    try {
      if (!boundingBox || boundingBox.length !== 4) {
        throw new Error('Invalid bounding box coordinates');
      }
      
      const connection = await this.getOrCreateConnection(cameraId);
      const camera = await Camera.findById(cameraId);
      
      // Check if auto-tracking is enabled
      if (!camera.settings.ptz.autoTrack) {
        console.log(`Auto-tracking is disabled for camera ${camera.name}`);
        return { success: false, message: 'Auto-tracking is disabled' };
      }
      
      // Calculate center of bounding box
      const centerX = (boundingBox[0] + boundingBox[2]) / 2;
      const centerY = (boundingBox[1] + boundingBox[3]) / 2;
      
      // Convert to normalized coordinates [-1, 1]
      const normalizedX = (centerX / frameWidth) * 2 - 1;
      const normalizedY = (centerY / frameHeight) * 2 - 1;
      
      // Calculate size of bounding box as percentage of frame
      const boxWidth = (boundingBox[2] - boundingBox[0]) / frameWidth;
      const boxHeight = (boundingBox[3] - boundingBox[1]) / frameHeight;
      
      // Calculate appropriate zoom level based on box size
      // Smaller box = higher zoom
      const idealZoom = Math.min(1 / boxWidth, 1 / boxHeight) * 0.5; // 50% of theoretical max zoom
      const zoomSpeed = Math.min(1, Math.max(-1, idealZoom - 1)); // Normalize to [-1, 1]
      
      // Calculate pan and tilt speeds based on how far the object is from center
      // Dead zone in the middle to prevent jitter
      const deadZone = 0.1;
      let panSpeed = 0;
      let tiltSpeed = 0;
      
      if (Math.abs(normalizedX) > deadZone) {
        panSpeed = normalizedX * 0.5; // Scale down for smoother movement
      }
      
      if (Math.abs(normalizedY) > deadZone) {
        tiltSpeed = normalizedY * 0.5; // Scale down for smoother movement
      }
      
      // Call the PTZ method with calculated speeds
      return this.ptz(cameraId, panSpeed, tiltSpeed, zoomSpeed);
    } catch (error) {
      console.error(`Error tracking anomaly: ${error.message}`);
      throw error;
    }
  }

  // Stop all movement
  async stopMovement(cameraId) {
    try {
      const connection = await this.getOrCreateConnection(cameraId);
      
      // In a real implementation, this would send stop commands to the camera
      console.log(`Stopping all movement for camera ${connection.name}`);
      
      // Mock the API call for development/testing
      return { success: true, message: 'Movement stopped' };
    } catch (error) {
      console.error(`Error stopping movement: ${error.message}`);
      throw error;
    }
  }

  // Helper method to get or create camera connection
  async getOrCreateConnection(cameraId) {
    if (this.cameraConnections[cameraId]) {
      // Update last activity timestamp
      this.cameraConnections[cameraId].lastActivity = new Date();
      return this.cameraConnections[cameraId];
    }
    
    return this.initializeCamera(cameraId);
  }
}

const ptzController = new PTZController();

// Express controller methods
exports.moveToPreset = async (req, res) => {
  try {
    const { cameraId, presetId } = req.params;
    
    if (!cameraId || !presetId) {
      return res.status(400).json({ msg: 'Camera ID and preset ID are required' });
    }
    
    const result = await ptzController.moveToPreset(cameraId, presetId);
    res.json(result);
  } catch (error) {
    console.error(`PTZ controller error: ${error.message}`);
    res.status(500).json({ msg: error.message });
  }
};

exports.ptz = async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { pan = 0, tilt = 0, zoom = 0 } = req.body;
    
    if (!cameraId) {
      return res.status(400).json({ msg: 'Camera ID is required' });
    }
    
    const result = await ptzController.ptz(cameraId, pan, tilt, zoom);
    res.json(result);
  } catch (error) {
    console.error(`PTZ controller error: ${error.message}`);
    res.status(500).json({ msg: error.message });
  }
};

exports.absoluteMove = async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { pan, tilt, zoom } = req.body;
    
    if (!cameraId) {
      return res.status(400).json({ msg: 'Camera ID is required' });
    }
    
    if (pan === undefined || tilt === undefined || zoom === undefined) {
      return res.status(400).json({ msg: 'Pan, tilt, and zoom values are required' });
    }
    
    const result = await ptzController.absoluteMove(cameraId, pan, tilt, zoom);
    res.json(result);
  } catch (error) {
    console.error(`PTZ controller error: ${error.message}`);
    res.status(500).json({ msg: error.message });
  }
};

exports.trackAnomaly = async (req, res) => {
  try {
    const { cameraId } = req.params;
    const { boundingBox, frameWidth, frameHeight } = req.body;
    
    if (!cameraId) {
      return res.status(400).json({ msg: 'Camera ID is required' });
    }
    
    if (!boundingBox || !frameWidth || !frameHeight) {
      return res.status(400).json({ msg: 'Bounding box and frame dimensions are required' });
    }
    
    const result = await ptzController.trackAnomaly(cameraId, boundingBox, frameWidth, frameHeight);
    res.json(result);
  } catch (error) {
    console.error(`PTZ controller error: ${error.message}`);
    res.status(500).json({ msg: error.message });
  }
};

exports.stopMovement = async (req, res) => {
  try {
    const { cameraId } = req.params;
    
    if (!cameraId) {
      return res.status(400).json({ msg: 'Camera ID is required' });
    }
    
    const result = await ptzController.stopMovement(cameraId);
    res.json(result);
  } catch (error) {
    console.error(`PTZ controller error: ${error.message}`);
    res.status(500).json({ msg: error.message });
  }
};

// Export the controller instance for direct use in other modules
exports.ptzController = ptzController; 