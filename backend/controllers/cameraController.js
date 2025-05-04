const Camera = require('../models/Camera');

// Get all cameras
exports.getCameras = async (req, res) => {
  try {
    const cameras = await Camera.find();
    res.json(cameras);
  } catch (error) {
    console.error('Error fetching cameras:', error);
    res.status(500).json({ message: 'Error fetching cameras' });
  }
};

// Create a new camera
exports.createCamera = async (req, res) => {
  try {
    const { name, location, ipAddress, type } = req.body;
    
    // Determine camera type based on IP address
    const cameraType = ipAddress ? 'ip_camera' : 'webcam';
    
    // Create new camera
    const camera = new Camera({
      name,
      location,
      ipAddress,
      type: cameraType,
      status: 'active',
      streamConfig: {
        protocol: 'http',
        port: 80,
        resolution: {
          width: 1280,
          height: 720
        },
        fps: 30
      }
    });

    await camera.save();
    res.status(201).json(camera);
  } catch (error) {
    console.error('Error creating camera:', error);
    res.status(500).json({ message: 'Error creating camera' });
  }
};

// Update a camera
exports.updateCamera = async (req, res) => {
  try {
    const { name, location, ipAddress, type, status } = req.body;
    const camera = await Camera.findById(req.params.id);

    if (!camera) {
      return res.status(404).json({ message: 'Camera not found' });
    }

    // Update camera type based on IP address
    const cameraType = ipAddress ? 'ip_camera' : 'webcam';

    camera.name = name || camera.name;
    camera.location = location || camera.location;
    camera.ipAddress = ipAddress || camera.ipAddress;
    camera.type = cameraType;
    camera.status = status || camera.status;

    await camera.save();
    res.json(camera);
  } catch (error) {
    console.error('Error updating camera:', error);
    res.status(500).json({ message: 'Error updating camera' });
  }
};

// Delete a camera
exports.deleteCamera = async (req, res) => {
  try {
    const camera = await Camera.findByIdAndDelete(req.params.id);
    if (!camera) {
      return res.status(404).json({ message: 'Camera not found' });
    }
    res.json({ message: 'Camera deleted successfully' });
  } catch (error) {
    console.error('Error deleting camera:', error);
    res.status(500).json({ message: 'Error deleting camera' });
  }
}; 