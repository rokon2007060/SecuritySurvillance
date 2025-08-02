import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardActions,
  CardMedia,
  Typography,
  Grid,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Snackbar,
  Alert,
  Tabs,
  Tab,
  Paper,
  FormControlLabel,
  Switch,
  Badge,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  Slider
} from '@mui/material';
import { 
  Add as AddIcon, 
  Delete as DeleteIcon, 
  Edit as EditIcon, 
  Videocam as VideocamIcon,
  Circle as CircleIcon,
  Fullscreen as FullscreenIcon,
  Warning as WarningIcon,
  PlayArrow as PlayIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../components/WebcamProcessor';
import PTZControls from '../components/PTZControls';
import CameraZoneEditor from '../components/CameraZoneEditor';
import VideoPlayback from '../components/VideoPlayback';
import { useUser } from '../contexts/UserContext';

// TabPanel component for tab content
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`camera-tabpanel-${index}`}
      aria-labelledby={`camera-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

const Cameras = () => {
  const [cameras, setCameras] = useState([]);
  const [open, setOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    ipAddress: '',
    status: 'active',
    type: 'fixed', // 'fixed' or 'ptz'
    cameraType: 'webcam', // 'webcam', 'ipcam', 'rtsp', 'onvif'
    streamConfig: {
      url: '',
      username: '',
      password: '',
      port: '',
      path: '',
      protocol: 'http',
      format: 'mjpeg'
    },
    recordingSettings: {
      enabled: false,
      schedule: '24/7',
      retention: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 50
    },
    ptz: {
      enabled: false,
      capabilities: {
        pan: false,
        tilt: false,
        zoom: false
      }
    },
    analytics: {
      enabled: true,
      features: {
        faceDetection: false,
        objectDetection: true,
        motionTracking: true,
        crowdAnalysis: false,
        violence: true
      }
    },
    resolution: {
      width: 1280,
      height: 720
    },
    accessLevel: 'restricted', // 'public', 'restricted', 'private'
    authorizedRoles: ['admin', 'security_officer'], // Which roles can view this camera
    authorizedUsers: [] // Specific users who can access this camera
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'detail'
  const [showLivePreview, setShowLivePreview] = useState(false); // Changed to false by default
  const [motionDetected, setMotionDetected] = useState({});
  const [formTab, setFormTab] = useState(0);
  const [users, setUsers] = useState([]);
  const { user } = useUser();

  useEffect(() => {
    fetchCameras();
    if (user && user.role === 'admin') {
      fetchUsers();
    }
  }, [user]);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/user-management', {
        headers: {
          'x-auth-token': token
        }
      });
      
      if (response.data.success) {
        setUsers(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchCameras = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/cameras', {
        headers: {
          'x-auth-token': token
        }
      });
      setCameras(response.data);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      setSnackbar({
        open: true,
        message: 'Failed to fetch cameras',
        severity: 'error'
      });
    }
  };

  const handleOpen = (camera = null) => {
    if (camera) {
      setEditingCamera(camera);
      // Ensure all nested objects are properly initialized
      const analytics = camera.analytics || { enabled: true };
      analytics.features = analytics.features || {
        faceDetection: false,
        objectDetection: true,
        motionTracking: true,
        crowdAnalysis: false,
        violence: true
      };

      setFormData({
        ...camera,
        type: camera.type || 'fixed',
        cameraType: camera.cameraType || 'webcam',
        streamConfig: camera.streamConfig || {
          url: '',
          username: '',
          password: '',
          port: '',
          path: '',
          protocol: 'http',
          format: 'mjpeg'
        },
        recordingSettings: camera.recordingSettings || {
          enabled: false,
          schedule: '24/7',
          retention: 30,
          motionOnly: false
        },
        motionDetection: camera.motionDetection || {
          enabled: true,
          sensitivity: 50
        },
        ptz: camera.ptz || {
          enabled: camera.type === 'ptz',
          capabilities: {
            pan: camera.type === 'ptz',
            tilt: camera.type === 'ptz',
            zoom: camera.type === 'ptz'
          }
        },
        analytics: analytics,
        resolution: camera.resolution || {
          width: 1280,
          height: 720
        },
        accessLevel: camera.accessLevel || 'restricted',
        authorizedRoles: camera.authorizedRoles || ['admin', 'security_officer'],
        authorizedUsers: camera.authorizedUsers || []
      });
    } else {
      setEditingCamera(null);
      setFormData({
        name: '',
        location: '',
        ipAddress: '',
        status: 'active',
        type: 'fixed',
        cameraType: 'webcam',
        streamConfig: {
          url: '',
          username: '',
          password: '',
          port: '',
          path: '',
          protocol: 'http',
          format: 'mjpeg'
        },
        recordingSettings: {
          enabled: false,
          schedule: '24/7',
          retention: 30,
          motionOnly: false
        },
        motionDetection: {
          enabled: true,
          sensitivity: 50
        },
        ptz: {
          enabled: false,
          capabilities: {
            pan: false,
            tilt: false,
            zoom: false
          }
        },
        analytics: {
          enabled: true,
          features: {
            faceDetection: false,
            objectDetection: true,
            motionTracking: true,
            crowdAnalysis: false,
            violence: true
          }
        },
        resolution: {
          width: 1280,
          height: 720
        },
        accessLevel: 'restricted',
        authorizedRoles: ['admin', 'security_officer'],
        authorizedUsers: []
      });
    }
    setOpen(true);
    setFormTab(0);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingCamera(null);
    setFormData({
      name: '',
      location: '',
      ipAddress: '',
      status: 'active',
      type: 'fixed',
      cameraType: 'webcam',
      streamConfig: {
        url: '',
        username: '',
        password: '',
        port: '',
        path: '',
        protocol: 'http',
        format: 'mjpeg'
      },
      recordingSettings: {
        enabled: false,
        schedule: '24/7',
        retention: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      ptz: {
        enabled: false,
        capabilities: {
          pan: false,
          tilt: false,
          zoom: false
        }
      },
      analytics: {
        enabled: true,
        features: {
          faceDetection: false,
          objectDetection: true,
          motionTracking: true,
          crowdAnalysis: false,
          violence: true
        }
      },
      resolution: {
        width: 1280,
        height: 720
      },
      accessLevel: 'restricted',
      authorizedRoles: ['admin', 'security_officer'],
      authorizedUsers: []
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      // Handle nested properties
      const parts = name.split('.');
      if (parts.length === 2) {
        const [parent, child] = parts;
        setFormData({
          ...formData,
          [parent]: {
            ...formData[parent],
            [child]: value
          }
        });
      } else if (parts.length === 3) {
        const [parent, child, grandchild] = parts;
        setFormData({
          ...formData,
          [parent]: {
            ...formData[parent],
            [child]: {
              ...formData[parent][child],
              [grandchild]: value
            }
          }
        });
      }
    } else {
      setFormData({
        ...formData,
        [name]: value
      });

      // Special handling for type changes
      if (name === 'type' && value === 'ptz') {
        setFormData(prev => ({
          ...prev,
          ptz: {
            ...prev.ptz,
            enabled: true,
            capabilities: {
              pan: true,
              tilt: true,
              zoom: true
            }
          }
        }));
      } else if (name === 'type' && value === 'fixed') {
        setFormData(prev => ({
          ...prev,
          ptz: {
            ...prev.ptz,
            enabled: false,
            capabilities: {
              pan: false,
              tilt: false,
              zoom: false
            }
          }
        }));
      }

      // Special handling for camera type changes
      if (name === 'cameraType') {
        if (value === 'rtsp') {
          setFormData(prev => ({
            ...prev,
            streamConfig: {
              ...prev.streamConfig,
              protocol: 'rtsp',
              format: 'h264',
              port: '554'
            }
          }));
        } else if (value === 'onvif') {
          setFormData(prev => ({
            ...prev,
            streamConfig: {
              ...prev.streamConfig,
              protocol: 'onvif',
              port: '80'
            }
          }));
        } else if (value === 'ipcam') {
          setFormData(prev => ({
            ...prev,
            streamConfig: {
              ...prev.streamConfig,
              protocol: 'http',
              format: 'mjpeg',
              port: '80'
            }
          }));
        }
      }
    }
  };

  const handleCheckboxChange = (e) => {
    const { name, checked } = e.target;
    
    if (name.includes('.')) {
      // Handle nested properties
      const parts = name.split('.');
      if (parts.length === 2) {
        const [parent, child] = parts;
        setFormData({
          ...formData,
          [parent]: {
            ...formData[parent],
            [child]: checked
          }
        });
      } else if (parts.length === 3) {
        const [parent, child, grandchild] = parts;
        setFormData({
          ...formData,
          [parent]: {
            ...formData[parent],
            [child]: {
              ...formData[parent][child],
              [grandchild]: checked
            }
          }
        });
      }
    } else {
      setFormData({
        ...formData,
        [name]: checked
      });
    }
  };

  const handleRoleSelectionChange = (event) => {
    const {
      target: { value },
    } = event;
    
    setFormData({
      ...formData,
      authorizedRoles: typeof value === 'string' ? value.split(',') : value,
    });
  };

  const handleUserSelectionChange = (event) => {
    const {
      target: { value },
    } = event;
    
    setFormData({
      ...formData,
      authorizedUsers: typeof value === 'string' ? value.split(',') : value,
    });
  };

  const handleFormTabChange = (event, newValue) => {
    setFormTab(newValue);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = editingCamera
        ? `http://localhost:5000/api/cameras/${editingCamera._id}`
        : 'http://localhost:5000/api/cameras';
      
      const method = editingCamera ? 'PUT' : 'POST';
      const token = localStorage.getItem('token');
      
      // Prepare the data for submission
      const submissionData = {
        ...formData,
        // If it's a webcam, clear unnecessary stream config
        streamConfig: formData.cameraType === 'webcam' 
          ? {} 
          : formData.streamConfig,
        // Update PTZ settings based on camera type
        ptz: {
          ...formData.ptz,
          enabled: formData.type === 'ptz'
        }
      };
      
      await axios({
        method,
        url,
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        data: submissionData
      });

      setSnackbar({
        open: true,
        message: `Camera ${editingCamera ? 'updated' : 'added'} successfully`,
        severity: 'success'
      });
      
      handleClose();
      fetchCameras();
    } catch (error) {
      console.error('Error saving camera:', error);
      setSnackbar({
        open: true,
        message: error.response?.data?.message || 'Failed to save camera',
        severity: 'error'
      });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this camera?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/cameras/${id}`, {
        headers: {
          'x-auth-token': token
        }
      });

      setSnackbar({
        open: true,
        message: 'Camera deleted successfully',
        severity: 'success'
      });
      
      fetchCameras();
      
      if (selectedCamera && selectedCamera._id === id) {
        setSelectedCamera(null);
        setViewMode('grid');
      }
    } catch (error) {
      console.error('Error deleting camera:', error);
      setSnackbar({
        open: true,
        message: 'Failed to delete camera',
        severity: 'error'
      });
    }
  };
  
  const handleCameraSelect = (camera) => {
    setSelectedCamera(camera);
    setViewMode('detail');
    setTabValue(0);
  };
  
  const handleBackToList = () => {
    setSelectedCamera(null);
    setViewMode('grid');
    setTabValue(0);
  };

  const handlePlayback = (camera) => {
    setSelectedCamera(camera);
    setViewMode('detail');
    setTabValue(camera.type === 'ptz' ? 3 : 2); // Set to Playback tab
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleZonesUpdated = async (updatedZones) => {
    try {
      if (!selectedCamera) return;
      
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/cameras/${selectedCamera._id}`, {
        settings: {
          ...selectedCamera.settings,
          zones: updatedZones
        }
      }, {
        headers: {
          'x-auth-token': token
        }
      });
      
      // Update the selected camera in state
      setSelectedCamera({
        ...selectedCamera,
        settings: {
          ...selectedCamera.settings,
          zones: updatedZones
        }
      });
      
      setSnackbar({
        open: true,
        message: 'Camera zones updated successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error updating camera zones:', error);
      setSnackbar({
        open: true,
        message: 'Failed to update camera zones',
        severity: 'error'
      });
    }
  };

  const handleMotionDetected = (cameraId, data) => {
    setMotionDetected(prev => ({
      ...prev,
      [cameraId]: {
        detected: true,
        timestamp: new Date(),
        data
      }
    }));
    
    // Auto-clear motion detection after 5 seconds
    setTimeout(() => {
      setMotionDetected(prev => ({
        ...prev,
        [cameraId]: {
          ...prev[cameraId],
          detected: false
        }
      }));
    }, 5000);
  };

  return (
    <Box sx={{ p: 3 }}>
      {viewMode === 'grid' ? (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h4">Camera Management</Typography>
            <Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={showLivePreview}
                    onChange={(e) => setShowLivePreview(e.target.checked)}
                    color="primary"
                  />
                }
                label="Enable Live Previews"
                sx={{ mr: 2 }}
              />
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={() => handleOpen()}
              >
                Add Camera
              </Button>
            </Box>
          </Box>

          {!showLivePreview && (
            <Alert severity="info" sx={{ mb: 3 }}>
              Live previews are disabled to prevent webcam conflicts. Enable them above to see camera feeds in the grid, 
              or click "View" on any camera for full controls.
            </Alert>
          )}

          <Grid container spacing={3}>
            {cameras.map((camera) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={camera._id}>
                <Card 
                  sx={{ 
                    height: '100%', 
                    display: 'flex', 
                    flexDirection: 'column',
                    position: 'relative',
                    border: motionDetected[camera._id]?.detected ? '2px solid red' : 'none'
                  }}
                >
                  {motionDetected[camera._id]?.detected && (
                    <Chip
                      icon={<WarningIcon />}
                      label="Motion Detected"
                      color="error"
                      size="small"
                      sx={{ 
                        position: 'absolute', 
                        top: 10, 
                        left: 10, 
                        zIndex: 2,
                        animation: 'pulse 1s infinite'
                      }}
                    />
                  )}
                  
                  {/* Camera Status Indicator */}
                  <Box 
                    sx={{ 
                      position: 'absolute', 
                      top: 10, 
                      right: 10, 
                      zIndex: 2, 
                      display: 'flex', 
                      alignItems: 'center' 
                    }}
                  >
                    <CircleIcon 
                      sx={{ 
                        fontSize: 12, 
                        mr: 0.5, 
                        color: camera.status === 'active' ? 'success.main' : 'error.main' 
                      }} 
                    />
                    <Typography variant="caption">
                      {camera.status === 'active' ? 'Online' : 'Offline'}
                    </Typography>
                  </Box>
                  
                  {/* Camera Preview */}
                  <Box 
                    sx={{ 
                      position: 'relative', 
                      height: 180, 
                      backgroundColor: '#111',
                      cursor: 'pointer'
                    }}
                    onClick={() => handleCameraSelect(camera)}
                  >
                    {showLivePreview ? (
                      <Box sx={{ height: '100%', overflow: 'hidden' }}>
                        <WebcamProcessor 
                          cameraId={camera._id}
                          type={camera.cameraType || camera.type || 'webcam'}
                          ipAddress={camera.ipAddress}
                          streamConfig={camera.streamConfig || {}}
                          cameraLocation={camera.location}
                          isPreview={true}
                          onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                          onError={(error) => console.log(`Camera ${camera.name} preview error:`, error)}
                        />
                      </Box>
                    ) : (
                      <Box 
                        sx={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center', 
                          height: '100%' 
                        }}
                      >
                        <VideocamIcon sx={{ fontSize: 48, opacity: 0.5 }} />
                      </Box>
                    )}
                    
                    <IconButton 
                      sx={{ 
                        position: 'absolute', 
                        bottom: 8, 
                        right: 8, 
                        backgroundColor: 'rgba(0,0,0,0.5)' 
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCameraSelect(camera);
                      }}
                    >
                      <FullscreenIcon />
                    </IconButton>
                  </Box>
                  
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" gutterBottom>
                      {camera.name}
                    </Typography>
                    <Typography color="textSecondary" gutterBottom>
                      Location: {camera.location}
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography color="textSecondary" variant="body2">
                        Type: {camera.type === 'ptz' ? 'PTZ' : 'Fixed'} 
                        {camera.cameraType && (
                          <Chip 
                            size="small" 
                            label={
                              camera.cameraType === 'webcam' ? 'Webcam' :
                              camera.cameraType === 'ipcam' ? 'IP Camera' :
                              camera.cameraType === 'rtsp' ? 'RTSP' :
                              camera.cameraType === 'onvif' ? 'ONVIF' : 
                              camera.cameraType
                            }
                            sx={{ ml: 1, fontSize: '0.7rem' }}
                            color={
                              camera.cameraType === 'webcam' ? 'primary' :
                              camera.cameraType === 'ipcam' ? 'secondary' :
                              camera.cameraType === 'rtsp' ? 'info' :
                              camera.cameraType === 'onvif' ? 'warning' : 
                              'default'
                            }
                          />
                        )}
                      </Typography>
                    </Box>
                  </CardContent>
                  
                  <CardActions>
                    <Button
                      startIcon={<VideocamIcon />}
                      onClick={() => handleCameraSelect(camera)}
                      size="small"
                    >
                      View
                    </Button>
                    <Button
                      startIcon={<PlayIcon />}
                      onClick={() => handlePlayback(camera)}
                      size="small"
                    >
                      Playback
                    </Button>
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpen(camera);
                      }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(camera._id);
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        </>
      ) : (
        // Camera detail view
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
            <Box>
              <Button variant="outlined" onClick={handleBackToList} sx={{ mr: 2 }}>
                Back to List
              </Button>
              <Typography variant="h4" component="span">
                {selectedCamera.name} - {selectedCamera.location}
              </Typography>
            </Box>
            <Box>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => handleOpen(selectedCamera)}
                sx={{ mr: 2 }}
              >
                Edit
              </Button>
              <Button
                variant="outlined"
                color="error"
                onClick={() => handleDelete(selectedCamera._id)}
              >
                Delete
              </Button>
            </Box>
          </Box>
          
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} md={8}>
              <Alert severity="info">
                Note: If the camera stream is unavailable, a webcam will be used as a fallback for development purposes.
              </Alert>
            </Grid>
            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="subtitle1" gutterBottom>Camera Details</Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Type:</Typography>
                  <Typography variant="body2" fontWeight="bold">
                    {selectedCamera.type === 'ptz' ? 'PTZ Camera' : 'Fixed Camera'}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Connection:</Typography>
                  <Chip 
                    size="small" 
                    label={
                      selectedCamera.cameraType === 'webcam' ? 'Webcam' :
                      selectedCamera.cameraType === 'ipcam' ? 'IP Camera' :
                      selectedCamera.cameraType === 'rtsp' ? 'RTSP' :
                      selectedCamera.cameraType === 'onvif' ? 'ONVIF' : 
                      selectedCamera.cameraType || 'Unknown'
                    }
                    color={
                      selectedCamera.cameraType === 'webcam' ? 'primary' :
                      selectedCamera.cameraType === 'ipcam' ? 'secondary' :
                      selectedCamera.cameraType === 'rtsp' ? 'info' :
                      selectedCamera.cameraType === 'onvif' ? 'warning' : 
                      'default'
                    }
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Status:</Typography>
                  <Chip 
                    size="small" 
                    label={selectedCamera.status}
                    color={
                      selectedCamera.status === 'active' ? 'success' :
                      selectedCamera.status === 'maintenance' ? 'warning' :
                      'error'
                    }
                  />
                </Box>
                {selectedCamera.ipAddress && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">IP Address:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {selectedCamera.ipAddress}
                    </Typography>
                  </Box>
                )}
                {selectedCamera.resolution && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Resolution:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {selectedCamera.resolution.width}x{selectedCamera.resolution.height}
                    </Typography>
                  </Box>
                )}
              </Paper>
            </Grid>
          </Grid>
          
          <Paper sx={{ mb: 3 }}>
            <Tabs value={tabValue} onChange={handleTabChange} centered>
              <Tab label="Live View" />
              {selectedCamera.type === 'ptz' && <Tab label="PTZ Controls" />}
              <Tab label="Zone Editor" />
              <Tab label="Playback" />
            </Tabs>
          </Paper>
          
          <TabPanel value={tabValue} index={0}>
            <Box sx={{ height: '70vh', position: 'relative' }}>
              <WebcamProcessor 
                cameraId={selectedCamera._id}
                type={selectedCamera.cameraType || selectedCamera.type || 'webcam'}
                ipAddress={selectedCamera.ipAddress}
                streamConfig={selectedCamera.streamConfig || {}}
                cameraLocation={selectedCamera.location}
                onMotionDetected={(data) => handleMotionDetected(selectedCamera._id, data)}
                onError={(error) => console.log(`Camera ${selectedCamera.name} detail error:`, error)}
              />
            </Box>
          </TabPanel>
          
          {selectedCamera.type === 'ptz' && (
            <TabPanel value={tabValue} index={1}>
              <PTZControls 
                cameraId={selectedCamera._id}
                onError={(message) => setSnackbar({
                  open: true,
                  message,
                  severity: 'error'
                })}
              />
            </TabPanel>
          )}
          
          <TabPanel value={tabValue} index={selectedCamera.type === 'ptz' ? 2 : 1}>
            <CameraZoneEditor 
              cameraId={selectedCamera._id}
              onZonesUpdated={handleZonesUpdated}
            />
          </TabPanel>
          
          <TabPanel value={tabValue} index={selectedCamera.type === 'ptz' ? 3 : 2}>
            <VideoPlayback 
              cameraId={selectedCamera._id}
              onError={(message) => setSnackbar({
                open: true,
                message,
                severity: 'error'
              })}
            />
          </TabPanel>
        </>
      )}

      {/* Camera Form Dialog */}
      <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>{editingCamera ? 'Edit Camera' : 'Add Camera'}</DialogTitle>
        <DialogContent>
          <Tabs value={formTab} onChange={handleFormTabChange} sx={{ mb: 2 }}>
            <Tab label="Basic Info" />
            <Tab label="Stream Config" />
            <Tab label="Recording" />
            <Tab label="Motion Detection" />
            <Tab label="Analytics" />
            <Tab label="Access Control" />
          </Tabs>
          
          <form>
            {/* Basic Info Tab */}
            <TabPanel value={formTab} index={0}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="name"
                    label="Camera Name"
                    value={formData.name}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    required
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="location"
                    label="Location"
                    value={formData.location}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    required
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    name="type"
                    label="Camera Type"
                    value={formData.type}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    SelectProps={{
                      native: true,
                    }}
                  >
                    <option value="fixed">Fixed Camera</option>
                    <option value="ptz">PTZ Camera</option>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    name="cameraType"
                    label="Connection Type"
                    value={formData.cameraType}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    SelectProps={{
                      native: true,
                    }}
                  >
                    <option value="webcam">Webcam</option>
                    <option value="ipcam">IP Camera</option>
                    <option value="rtsp">RTSP Stream</option>
                    <option value="onvif">ONVIF Camera</option>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="ipAddress"
                    label="IP Address"
                    value={formData.ipAddress}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    helperText="Leave empty for local webcam"
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    name="status"
                    label="Status"
                    value={formData.status}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    SelectProps={{
                      native: true,
                    }}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="maintenance">Maintenance</option>
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="resolution.width"
                    label="Resolution Width"
                    value={formData.resolution.width}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    type="number"
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="resolution.height"
                    label="Resolution Height"
                    value={formData.resolution.height}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    type="number"
                  />
                </Grid>
              </Grid>
            </TabPanel>
            
            {/* Stream Config Tab */}
            <TabPanel value={formTab} index={1}>
              <Grid container spacing={2}>
                {formData.cameraType !== 'webcam' && (
                  <>
                    <Grid item xs={12}>
                      <Typography variant="subtitle1" gutterBottom>
                        Stream Configuration
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="streamConfig.url"
                        label="Stream URL"
                        value={formData.streamConfig.url}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        helperText="Complete URL if known, otherwise we'll build it from the components below"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        name="streamConfig.protocol"
                        label="Protocol"
                        value={formData.streamConfig.protocol}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        SelectProps={{
                          native: true,
                        }}
                      >
                        <option value="http">HTTP</option>
                        <option value="https">HTTPS</option>
                        <option value="rtsp">RTSP</option>
                        <option value="ws">WebSocket</option>
                        <option value="wss">Secure WebSocket</option>
                        <option value="onvif">ONVIF</option>
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="streamConfig.port"
                        label="Port"
                        value={formData.streamConfig.port}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        placeholder="80, 554, etc."
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="streamConfig.path"
                        label="Path"
                        value={formData.streamConfig.path}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        placeholder="/video, /stream.mjpg, etc."
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        name="streamConfig.format"
                        label="Stream Format"
                        value={formData.streamConfig.format}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        SelectProps={{
                          native: true,
                        }}
                      >
                        <option value="mjpeg">MJPEG</option>
                        <option value="h264">H.264</option>
                        <option value="raw">Raw</option>
                      </TextField>
                    </Grid>
                    <Grid item xs={12}>
                      <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
                        Authentication
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="streamConfig.username"
                        label="Username"
                        value={formData.streamConfig.username}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="streamConfig.password"
                        label="Password"
                        value={formData.streamConfig.password}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        type="password"
                      />
                    </Grid>
                  </>
                )}
                {formData.cameraType === 'webcam' && (
                  <Grid item xs={12}>
                    <Alert severity="info">
                      No additional configuration needed for webcam. The system will use the browser's webcam API.
                    </Alert>
                  </Grid>
                )}
              </Grid>
            </TabPanel>
            
            {/* Recording Tab */}
            <TabPanel value={formTab} index={2}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.recordingSettings.enabled}
                        onChange={handleCheckboxChange}
                        name="recordingSettings.enabled"
                      />
                    }
                    label="Enable Recording"
                  />
                </Grid>
                {formData.recordingSettings.enabled && (
                  <>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        select
                        name="recordingSettings.schedule"
                        label="Recording Schedule"
                        value={formData.recordingSettings.schedule}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        SelectProps={{
                          native: true,
                        }}
                      >
                        <option value="24/7">24/7 (Continuous)</option>
                        <option value="business-hours">Business Hours (9AM-5PM)</option>
                        <option value="night">Night (8PM-6AM)</option>
                        <option value="custom">Custom Schedule</option>
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        name="recordingSettings.retention"
                        label="Retention Period (Days)"
                        value={formData.recordingSettings.retention}
                        onChange={handleChange}
                        fullWidth
                        margin="normal"
                        type="number"
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.recordingSettings.motionOnly}
                            onChange={handleCheckboxChange}
                            name="recordingSettings.motionOnly"
                          />
                        }
                        label="Record only when motion is detected"
                      />
                    </Grid>
                  </>
                )}
              </Grid>
            </TabPanel>
            
            {/* Motion Detection Tab */}
            <TabPanel value={formTab} index={3}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.motionDetection.enabled}
                        onChange={handleCheckboxChange}
                        name="motionDetection.enabled"
                      />
                    }
                    label="Enable Motion Detection"
                  />
                </Grid>
                {formData.motionDetection.enabled && (
                  <Grid item xs={12}>
                    <Typography gutterBottom>Sensitivity</Typography>
                    <Slider
                      value={formData.motionDetection.sensitivity}
                      onChange={(e, newValue) => 
                        setFormData({
                          ...formData,
                          motionDetection: {
                            ...formData.motionDetection,
                            sensitivity: newValue
                          }
                        })
                      }
                      valueLabelDisplay="auto"
                      step={5}
                      marks
                      min={0}
                      max={100}
                    />
                    <Typography variant="caption" color="textSecondary">
                      Low sensitivity may miss some motion, high sensitivity may trigger false alarms
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </TabPanel>
            
            {/* Analytics Tab */}
            <TabPanel value={formTab} index={4}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={formData.analytics.enabled}
                        onChange={handleCheckboxChange}
                        name="analytics.enabled"
                      />
                    }
                    label="Enable Video Analytics"
                  />
                </Grid>
                {formData.analytics.enabled && (
                  <>
                    <Grid item xs={12}>
                      <Typography variant="subtitle1" gutterBottom>
                        Detection Features
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.analytics.features.objectDetection}
                            onChange={handleCheckboxChange}
                            name="analytics.features.objectDetection"
                          />
                        }
                        label="Object Detection"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.analytics.features.faceDetection}
                            onChange={handleCheckboxChange}
                            name="analytics.features.faceDetection"
                          />
                        }
                        label="Face Detection"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.analytics.features.motionTracking}
                            onChange={handleCheckboxChange}
                            name="analytics.features.motionTracking"
                          />
                        }
                        label="Motion Tracking"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.analytics.features.crowdAnalysis}
                            onChange={handleCheckboxChange}
                            name="analytics.features.crowdAnalysis"
                          />
                        }
                        label="Crowd Analysis"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={formData.analytics.features.violence}
                            onChange={handleCheckboxChange}
                            name="analytics.features.violence"
                          />
                        }
                        label="Violence Detection"
                      />
                    </Grid>
                  </>
                )}
              </Grid>
            </TabPanel>
            
            {/* Access Control Tab */}
            <TabPanel value={formTab} index={5}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    select
                    name="accessLevel"
                    label="Access Level"
                    value={formData.accessLevel}
                    onChange={handleChange}
                    fullWidth
                    margin="normal"
                    SelectProps={{
                      native: true,
                    }}
                  >
                    <option value="public">Public (All users)</option>
                    <option value="restricted">Restricted (Based on roles)</option>
                    <option value="private">Private (Specific users only)</option>
                  </TextField>
                </Grid>
                
                {formData.accessLevel === 'restricted' && (
                  <Grid item xs={12}>
                    <FormControl fullWidth margin="normal">
                      <InputLabel>Authorized Roles</InputLabel>
                      <Select
                        multiple
                        value={formData.authorizedRoles}
                        onChange={handleRoleSelectionChange}
                        renderValue={(selected) => selected.join(', ')}
                      >
                        <MenuItem value="admin">
                          <Checkbox checked={formData.authorizedRoles.indexOf('admin') > -1} />
                          <ListItemText primary="Admin" />
                        </MenuItem>
                        <MenuItem value="security_officer">
                          <Checkbox checked={formData.authorizedRoles.indexOf('security_officer') > -1} />
                          <ListItemText primary="Security Officer" />
                        </MenuItem>
                        <MenuItem value="gatekeeper">
                          <Checkbox checked={formData.authorizedRoles.indexOf('gatekeeper') > -1} />
                          <ListItemText primary="Gatekeeper" />
                        </MenuItem>
                        <MenuItem value="operator">
                          <Checkbox checked={formData.authorizedRoles.indexOf('operator') > -1} />
                          <ListItemText primary="Operator" />
                        </MenuItem>
                        <MenuItem value="viewer">
                          <Checkbox checked={formData.authorizedRoles.indexOf('viewer') > -1} />
                          <ListItemText primary="Viewer" />
                        </MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                )}
                
                {formData.accessLevel === 'private' && (
                  <Grid item xs={12}>
                    <FormControl fullWidth margin="normal">
                      <InputLabel>Authorized Users</InputLabel>
                      <Select
                        multiple
                        value={formData.authorizedUsers}
                        onChange={handleUserSelectionChange}
                        renderValue={(selected) => selected.join(', ')}
                      >
                        {users.map((user) => (
                          <MenuItem key={user._id} value={user._id}>
                            <Checkbox checked={formData.authorizedUsers.indexOf(user._id) > -1} />
                            <ListItemText primary={`${user.username} (${user.role})`} />
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                )}
              </Grid>
            </TabPanel>
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Cameras; 