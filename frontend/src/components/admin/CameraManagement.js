import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormGroup,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Chip,
  Snackbar,
  Alert,
  Card,
  CardContent,
  CardActions,
  CardMedia,
  Tabs,
  Tab,
  Badge,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Slider,
  Checkbox,
  CircularProgress,
  Fade,
  Zoom,
  Grow,
  Slide
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Videocam as VideocamIcon,
  Settings as SettingsIcon,
  ViewList as ViewListIcon,
  GridView as GridViewIcon,
  Fullscreen as FullscreenIcon,
  Circle as CircleIcon,
  Warning as WarningIcon,
  PlayArrow as PlayArrowIcon,
  History as HistoryIcon,
  ControlCamera as ControlCameraIcon,
  Crop as CropIcon,
  Close as CloseIcon,
  ExpandMore as ExpandMoreIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  LiveTv as LiveTvIcon,
  PlayCircleOutline as PlayCircleOutlineIcon,
  Settings as SettingsIcon2,
  Security as SecurityIcon,
  LocationOn as LocationOnIcon,
  Info as InfoIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Pause as PauseIcon,
  Stop as StopIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  RotateLeft as RotateLeftIcon,
  RotateRight as RotateRightIcon,
  PanTool as PanToolIcon,
  AutoMode as AutoModeIcon,
  Sensors as SensorsIcon,
  Analytics as AnalyticsIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../WebcamProcessor';
import PTZControls from '../PTZControls';
import CameraZoneEditor from '../CameraZoneEditor';
import CameraPlayback from '../CameraPlayback';
import './CameraManagement.css';

// Enhanced CSS animations
const enhancedAnimations = `
  @keyframes pulse {
    0% {
      transform: scale(1);
      opacity: 1;
    }
    50% {
      transform: scale(1.05);
      opacity: 0.7;
    }
    100% {
      transform: scale(1);
      opacity: 1;
    }
  }

  @keyframes glow {
    0% {
      box-shadow: 0 0 5px rgba(59, 130, 246, 0.5);
    }
    50% {
      box-shadow: 0 0 20px rgba(59, 130, 246, 0.8);
    }
    100% {
      box-shadow: 0 0 5px rgba(59, 130, 246, 0.5);
    }
  }

  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .camera-card {
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    animation: slideIn 0.6s ease-out;
  }

  .camera-card:hover {
    transform: translateY(-4px) scale(1.02);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  }

  .status-indicator {
    animation: glow 2s ease-in-out infinite;
  }

  .motion-detected {
    animation: pulse 1s infinite;
  }

  .professional-gradient {
    background: linear-gradient(135deg, #1a365d 0%, #0f2444 100%);
  }

  .secondary-gradient {
    background: linear-gradient(135deg, #e53e3e 0%, #c53030 100%);
  }

  .success-gradient {
    background: linear-gradient(135deg, #38a169 0%, #2f855a 100%);
  }

  .warning-gradient {
    background: linear-gradient(135deg, #ed8936 0%, #dd6b20 100%);
  }

  .error-gradient {
    background: linear-gradient(135deg, #e53e3e 0%, #c53030 100%);
  }
`;

// Inject enhanced CSS animations
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = enhancedAnimations;
  document.head.appendChild(style);
}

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
        <Fade in={true} timeout={300}>
          <Box sx={{ p: 3 }}>
            {children}
          </Box>
        </Fade>
      )}
    </div>
  );
}

const CameraManagement = () => {
  // State
  const [cameras, setCameras] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Dialog states
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [openFilterDialog, setOpenFilterDialog] = useState(false);
  
  // View states
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'table'
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [motionDetected, setMotionDetected] = useState({});
  
  // Enhanced states for operational features
  const [tabValue, setTabValue] = useState(0);
  const [selectedCameraForView, setSelectedCameraForView] = useState(null);
  const [showCameraView, setShowCameraView] = useState(false);
  const [showPlaybackDialog, setShowPlaybackDialog] = useState(false);
  const [showZoneEditor, setShowZoneEditor] = useState(false);
  const [showPTZControls, setShowPTZControls] = useState(false);
  
  // Form data for camera management
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    ipAddress: '',
    status: 'active',
    type: 'webcam', // Changed from 'fixed' to 'webcam'
    cameraType: 'webcam',
    description: '',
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
      sensitivity: 50,
      zones: []
    },
    ptzSettings: {
      enabled: false,
      panRange: [-180, 180],
      tiltRange: [-90, 90],
      zoomRange: [1, 10]
    },
    assignedUsers: [],
    assignedRoles: []
  });
  
  // Filter states
  const [filters, setFilters] = useState({
    location: '',
    type: '',
    status: '',
    sortBy: 'name',
    sortOrder: 'asc'
  });
  
  // Pagination states
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Notification states
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'success'
  });

  // Users for assignment
  const [users, setUsers] = useState([]);
  const [roles] = useState([
    'admin',
    'security_officer', 
    'operator',
    'gatekeeper',
    'viewer'
  ]);

  useEffect(() => {
    fetchCameras();
    fetchUsers();
  }, []);

  const fetchCameras = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        ...filters,
        page: page + 1,
        limit: rowsPerPage
      }).toString();
      
      const response = await axios.get(`http://localhost:5000/api/camera-management?${queryParams}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (response.data.success) {
      setCameras(response.data.data);
      } else {
        setError('Failed to fetch cameras');
      }
    } catch (error) {
      console.error('Error fetching cameras:', error);
      setError('Error fetching cameras');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/users', {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      // Handle different response structures
      let usersData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        usersData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        usersData = response.data;
      } else if (response.data && Array.isArray(response.data.users)) {
        // Nested users array
        usersData = response.data.users;
      } else {
        // Fallback to empty array
        usersData = [];
        console.warn('Unexpected users API response structure:', response.data);
      }
      
      // Ensure users is always an array
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (error) {
      console.error('Error fetching users:', error);
      // Set empty array on error to prevent crashes
      setUsers([]);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleNestedInputChange = (category, name, value) => {
    setFormData(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [name]: value
      }
    }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  const resetFilters = () => {
    setFilters({
      location: '',
      type: '',
      status: '',
      sortBy: 'name',
      sortOrder: 'asc'
    });
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const createCamera = async () => {
    try {
      const response = await axios.post('http://localhost:5000/api/camera-management', formData, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (response.data.success) {
      showNotification('Camera created successfully', 'success');
      setOpenAddDialog(false);
      resetFormData();
        fetchCameras();
      } else {
        showNotification('Failed to create camera', 'error');
      }
    } catch (error) {
      console.error('Error creating camera:', error);
      showNotification('Error creating camera', 'error');
    }
  };

  const updateCamera = async () => {
    try {
      const response = await axios.put(`http://localhost:5000/api/camera-management/${selectedCamera._id}`, formData, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (response.data.success) {
      showNotification('Camera updated successfully', 'success');
      setOpenEditDialog(false);
        resetFormData();
        fetchCameras();
      } else {
        showNotification('Failed to update camera', 'error');
      }
    } catch (error) {
      console.error('Error updating camera:', error);
      showNotification('Error updating camera', 'error');
    }
  };

  const deleteCamera = async () => {
    try {
      const response = await axios.delete(`http://localhost:5000/api/camera-management/${selectedCamera._id}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (response.data.success) {
      showNotification('Camera deleted successfully', 'success');
      setOpenDeleteDialog(false);
        fetchCameras();
      } else {
        showNotification('Failed to delete camera', 'error');
      }
    } catch (error) {
      console.error('Error deleting camera:', error);
      showNotification('Error deleting camera', 'error');
    }
  };

  const resetFormData = () => {
    setFormData({
      name: '',
      location: '',
      ipAddress: '',
      status: 'active',
      type: 'webcam', // Changed from 'fixed' to 'webcam'
      cameraType: 'webcam',
      description: '',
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
        sensitivity: 50,
        zones: []
      },
      ptzSettings: {
        enabled: false,
        panRange: [-180, 180],
        tiltRange: [-90, 90],
        zoomRange: [1, 10]
      },
      assignedUsers: [],
      assignedRoles: []
    });
  };

  const handleEditCamera = (camera) => {
    setSelectedCamera(camera);
    setFormData({
      name: camera.name || '',
      location: camera.location || '',
      ipAddress: camera.ipAddress || '',
      status: camera.status || 'active',
      type: camera.type || 'fixed',
      cameraType: camera.cameraType || 'webcam',
      description: camera.description || '',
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
        sensitivity: 50,
        zones: []
      },
      ptzSettings: camera.ptzSettings || {
        enabled: false,
        panRange: [-180, 180],
        tiltRange: [-90, 90],
        zoomRange: [1, 10]
      },
      assignedUsers: camera.assignedUsers || [],
      assignedRoles: camera.assignedRoles || []
    });
    setOpenEditDialog(true);
  };

  const handleDeleteCamera = (camera) => {
    setSelectedCamera(camera);
    setOpenDeleteDialog(true);
  };

  const showNotification = (message, severity = 'success') => {
    setNotification({
      open: true,
      message,
      severity
    });
  };

  const handleCloseNotification = () => {
    setNotification(prev => ({ ...prev, open: false }));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'inactive':
        return 'default';
      case 'maintenance':
        return 'warning';
      case 'error':
        return 'error';
      default:
        return 'default';
    }
  };

  const getCameraTypeDisplayName = (type) => {
    switch (type) {
      case 'webcam':
        return 'Web Camera';
      case 'ipcam':
        return 'IP Camera';
      case 'rtsp':
        return 'RTSP Stream';
      case 'ptz_camera':
        return 'PTZ Camera';
      default:
        return type;
    }
  };

  // Enhanced operational functions
  const handleCameraView = (camera) => {
    setSelectedCameraForView(camera);
    setShowCameraView(true);
    setTabValue(0); // Start with live view
  };

  const handleFullscreenToggle = (camera) => {
    if (fullscreenCamera && fullscreenCamera._id === camera._id) {
      setFullscreenCamera(null);
    } else {
      setFullscreenCamera(camera);
    }
  };

  const handleMotionDetected = (cameraId, data) => {
    setMotionDetected(prev => ({
      ...prev,
      [cameraId]: data
    }));
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handlePlayback = (camera) => {
    setSelectedCameraForView(camera);
    setShowPlaybackDialog(true);
  };

  const handleZoneEditor = (camera) => {
    setSelectedCameraForView(camera);
    setShowZoneEditor(true);
  };

  const handlePTZControls = (camera) => {
    setSelectedCameraForView(camera);
    setShowPTZControls(true);
  };

  const handleBackToList = () => {
    setShowCameraView(false);
    setShowPlaybackDialog(false);
    setShowZoneEditor(false);
    setShowPTZControls(false);
    setSelectedCameraForView(null);
  };

  // Render functions
  const renderGridView = () => (
    <Grid container spacing={3}>
      {cameras.map((camera, index) => (
        <Grid item xs={12} sm={6} md={4} lg={3} key={camera._id}>
          <Grow in={true} timeout={600 + index * 100}>
            <Card 
              className="camera-card"
              sx={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column',
                position: 'relative',
                background: 'linear-gradient(135deg,rgb(245, 245, 248) 0%,rgb(202, 225, 247) 100%)',
                border: '1px solid #e2e8f0',
                borderRadius: '16px',
                overflow: 'hidden',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
                '&:hover': {
                  transform: 'translateY(-4px) scale(1.02)',
                  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)',
                }
              }}
            >
              <CardMedia
                component="div"
                sx={{ 
                  height: 200,
                  position: 'relative',
                  backgroundColor: '#1a202c',
                  display: 'flex', 
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                {showLivePreview ? (
                  <WebcamProcessor 
                    cameraId={camera._id}
                    cameraName={camera.name}
                    onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <Box sx={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    alignItems: 'center',
                    color: '#64748B'
                  }}>
                    <VideocamIcon sx={{ fontSize: 60, mb: 1 }} />
                    <Typography variant="body2">Live Preview Disabled</Typography>
                  </Box>
                )}
                
                {/* Enhanced Status indicator */}
                <Chip
                  label={camera.status}
                  color={getStatusColor(camera.status)}
                  size="small"
                  className={camera.status === 'active' ? 'status-indicator' : ''}
                  sx={{ 
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    fontWeight: 600,
                    fontSize: '0.7rem',
                    letterSpacing: '0.5px'
                  }}
                />
                
                {/* Enhanced Motion detection indicator */}
                {motionDetected[camera._id] && (
                  <Chip
                    icon={<WarningIcon />}
                    label="MOTION"
                    color="warning"
                    size="small"
                    className="motion-detected"
                    sx={{ 
                      position: 'absolute', 
                      top: 12,
                      left: 12,
                      fontWeight: 700,
                      fontSize: '0.7rem',
                      letterSpacing: '0.5px'
                    }}
                  />
                )}

                {/* Camera Type Badge */}
                <Chip
                  label={getCameraTypeDisplayName(camera.type)}
                  size="small"
                  sx={{ 
                    position: 'absolute',
                    bottom: 12,
                    left: 12,
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    color: '#CBD5E1',
                    fontWeight: 500,
                    fontSize: '0.65rem',
                    letterSpacing: '0.3px'
                  }}
                />
              </CardMedia>
              
              <CardContent sx={{ flexGrow: 1, p: 2 }}>
                <Typography 
                  variant="h6" 
                  component="h2" 
                  gutterBottom
                  sx={{ 
                    fontWeight: 600,
                    color: '#1a202c',
                    fontSize: '1.1rem',
                    mb: 1
                  }}
                >
                  {camera.name}
                </Typography>
                
                <Typography 
                  variant="body2" 
                  color="text.secondary" 
                  gutterBottom
                  sx={{ 
                    display: 'flex', 
                    alignItems: 'center',
                    mb: 1,
                    fontSize: '0.875rem',
                    color: '#4a5568'
                  }}
                >
                  <LocationOnIcon sx={{ fontSize: 16, mr: 0.5, color: '#3182ce' }} />
                  {camera.location}
                </Typography>
                
                {camera.description && (
                  <Typography 
                    variant="body2" 
                    sx={{ 
                      mt: 1,
                      color: '#64748b',
                      fontSize: '0.8rem',
                      lineHeight: 1.4
                    }}
                  >
                    {camera.description}
                  </Typography>
                )}
              </CardContent>
              
              <CardActions sx={{ 
                justifyContent: 'space-between', 
                p: 2,
                pt: 0,
                borderTop: '1px solid #e2e8f0'
              }}>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <Tooltip title="View Camera">
                    <IconButton
                      size="small"
                      onClick={() => handleCameraView(camera)}
                      sx={{
                        color: '#3182ce',
                        '&:hover': {
                          backgroundColor: 'rgba(49, 130, 206, 0.1)',
                          transform: 'scale(1.1)',
                        }
                      }}
                    >
                      <VisibilityIcon />
                    </IconButton>
                  </Tooltip>
                  
                  <Tooltip title="Playback">
                    <IconButton
                    size="small" 
                      onClick={() => handlePlayback(camera)}
                      sx={{
                        color: '#e53e3e',
                        '&:hover': {
                          backgroundColor: 'rgba(229, 62, 62, 0.1)',
                          transform: 'scale(1.1)',
                        }
                      }}
                    >
                      <PlayCircleOutlineIcon />
                    </IconButton>
                  </Tooltip>
                  
                  <Tooltip title="Zone Editor">
                    <IconButton
                      size="small"
                      onClick={() => handleZoneEditor(camera)}
                      sx={{
                        color: '#38a169',
                        '&:hover': {
                          backgroundColor: 'rgba(56, 161, 105, 0.1)',
                          transform: 'scale(1.1)',
                        }
                      }}
                    >
                      <CropIcon />
                    </IconButton>
                  </Tooltip>
                  
                  {camera.ptzSettings?.enabled && (
                    <Tooltip title="PTZ Controls">
                      <IconButton
                        size="small"
                        onClick={() => handlePTZControls(camera)}
                        sx={{
                          color: '#ed8936',
                          '&:hover': {
                            backgroundColor: 'rgba(237, 137, 54, 0.1)',
                            transform: 'scale(1.1)',
                          }
                        }}
                      >
                        <ControlCameraIcon />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
                
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <Tooltip title="Edit Camera">
                    <IconButton
                      size="small"
                      onClick={() => handleEditCamera(camera)}
                      sx={{
                        color: '#3182ce',
                        '&:hover': {
                          backgroundColor: 'rgba(49, 130, 206, 0.1)',
                          transform: 'scale(1.1)',
                        }
                      }}
                    >
                      <EditIcon />
                    </IconButton>
                  </Tooltip>
                  
                  <Tooltip title="Delete Camera">
                    <IconButton 
                      size="small" 
                      onClick={() => handleDeleteCamera(camera)}
                      sx={{
                        color: '#e53e3e',
                        '&:hover': {
                          backgroundColor: 'rgba(229, 62, 62, 0.1)',
                          transform: 'scale(1.1)',
                        }
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
              </CardActions>
            </Card>
          </Grow>
        </Grid>
      ))}
    </Grid>
  );

  const renderTableView = () => (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Status</TableCell>
            <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
          {cameras
            .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
            .map((camera) => (
                <TableRow key={camera._id}>
                  <TableCell>{camera.name}</TableCell>
                  <TableCell>{camera.location}</TableCell>
                  <TableCell>{getCameraTypeDisplayName(camera.type)}</TableCell>
                  <TableCell>
                    <Chip 
                    label={camera.status}
                      color={getStatusColor(camera.status)}
                    size="small"
                    />
                  </TableCell>
                <TableCell>
                  <Box display="flex" gap={1}>
                    <IconButton
                      size="small"
                      onClick={() => handleCameraView(camera)}
                      title="View Camera"
                    >
                      <VisibilityIcon />
                      </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handlePlayback(camera)}
                      title="Playback"
                    >
                      <PlayCircleOutlineIcon />
                      </IconButton>
                      <IconButton 
                        size="small" 
                      onClick={() => handleZoneEditor(camera)}
                      title="Zone Editor"
                    >
                      <CropIcon />
                    </IconButton>
                    {camera.ptzSettings?.enabled && (
                      <IconButton
                        size="small"
                        onClick={() => handlePTZControls(camera)}
                        title="PTZ Controls"
                      >
                        <ControlCameraIcon />
                      </IconButton>
                    )}
                    <IconButton
                      size="small"
                      onClick={() => handleEditCamera(camera)}
                      title="Edit Camera"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                        onClick={() => handleDeleteCamera(camera)}
                      title="Delete Camera"
                      color="error"
                      >
                      <DeleteIcon />
                      </IconButton>
                  </Box>
                  </TableCell>
                </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination
        rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={cameras.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </TableContainer>
  );

  const renderFullscreenView = () => {
    if (!fullscreenCamera) return null;

    return (
    <Dialog
      open={!!fullscreenCamera}
      onClose={() => setFullscreenCamera(null)}
      maxWidth="lg"
      fullWidth
    >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">
              {fullscreenCamera.name} - {fullscreenCamera.location}
          </Typography>
            <IconButton onClick={() => setFullscreenCamera(null)}>
              <CloseIcon />
            </IconButton>
        </Box>
      </DialogTitle>
        <DialogContent>
          <Box sx={{ height: '70vh', position: 'relative' }}>
            <WebcamProcessor 
              cameraId={fullscreenCamera._id}
              cameraName={fullscreenCamera.name}
              onMotionDetected={(data) => handleMotionDetected(fullscreenCamera._id, data)}
              style={{ width: '100%', height: '100%' }}
            />
          </Box>
        </DialogContent>
      </Dialog>
    );
  };

  const renderCameraView = () => {
    if (!selectedCameraForView) return null;

    return (
      <Dialog
        open={showCameraView}
        onClose={handleBackToList}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              {selectedCameraForView.name} - {selectedCameraForView.location}
            </Typography>
            <IconButton onClick={handleBackToList}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Tabs value={tabValue} onChange={handleTabChange} sx={{ mb: 2 }}>
            <Tab label="Live View" />
            <Tab label="Playback" />
            <Tab label="Zone Editor" />
            {selectedCameraForView.ptzSettings?.enabled && (
              <Tab label="PTZ Controls" />
            )}
            <Tab label="Settings" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Box sx={{ height: '60vh', position: 'relative' }}>
              <WebcamProcessor
                cameraId={selectedCameraForView._id}
                cameraName={selectedCameraForView.name}
                onMotionDetected={(data) => handleMotionDetected(selectedCameraForView._id, data)}
                style={{ width: '100%', height: '100%' }}
              />
        </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <CameraPlayback
              cameraId={selectedCameraForView._id}
              cameraName={selectedCameraForView.name}
              onClose={handleBackToList}
            />
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <CameraZoneEditor
              cameraId={selectedCameraForView._id}
              cameraName={selectedCameraForView.name}
              onClose={handleBackToList}
            />
          </TabPanel>

          {selectedCameraForView.ptzSettings?.enabled && (
            <TabPanel value={tabValue} index={3}>
              <PTZControls
                cameraId={selectedCameraForView._id}
                cameraName={selectedCameraForView.name}
                onClose={handleBackToList}
              />
            </TabPanel>
          )}

          <TabPanel value={tabValue} index={selectedCameraForView.ptzSettings?.enabled ? 4 : 3}>
            <Box>
              <Typography variant="h6" gutterBottom>
                Camera Settings
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Basic Information
                      </Typography>
                      <Typography variant="body2">
                        <strong>Name:</strong> {selectedCameraForView.name}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Location:</strong> {selectedCameraForView.location}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Type:</strong> {getCameraTypeDisplayName(selectedCameraForView.type)}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Status:</strong> {selectedCameraForView.status}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Recording Settings
                      </Typography>
                      <Typography variant="body2">
                        <strong>Enabled:</strong> {selectedCameraForView.recordingSettings?.enabled ? 'Yes' : 'No'}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Schedule:</strong> {selectedCameraForView.recordingSettings?.schedule || '24/7'}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Retention:</strong> {selectedCameraForView.recordingSettings?.retention || 30} days
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </Box>
          </TabPanel>
      </DialogContent>
    </Dialog>
  );
  };

  return (
    <Container maxWidth={false}>
      <Fade in={true} timeout={500}>
        <Paper sx={{ 
          p: 3, 
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
        }}>
          {/* Enhanced Header */}
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
            <Box>
              <Typography 
                variant="h3" 
                component="h1"
                sx={{
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  mb: 1
                }}
              >
                Camera Management
              </Typography>
              <Typography 
                variant="subtitle1" 
                color="text.secondary"
                sx={{ 
                  fontWeight: 500,
                  opacity: 0.8
                }}
              >
                Enterprise surveillance system control center
              </Typography>
            </Box>
            
            <Box display="flex" gap={2}>
              <Tooltip title="Filter Cameras">
                <Button
                  variant="outlined"
                  startIcon={<FilterListIcon />}
                  onClick={() => setOpenFilterDialog(true)}
                  sx={{
                    borderColor: '#2563EB',
                    color: '#2563EB',
                    '&:hover': {
                      borderColor: '#3B82F6',
                      backgroundColor: 'rgba(37, 99, 235, 0.08)',
                    }
                  }}
                >
                  Filters
                </Button>
              </Tooltip>
              
              <Tooltip title="Refresh Data">
                <Button
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  onClick={fetchCameras}
                  sx={{
                    borderColor: '#EF4444',
                    color: '#EF4444',
                    '&:hover': {
                      borderColor: '#F87171',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                    }
                  }}
                >
                  Refresh
                </Button>
              </Tooltip>
              
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setOpenAddDialog(true)}
                sx={{
                  background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                  color: '#FFFFFF',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
                    color: '#FFFFFF',
                    transform: 'translateY(-1px)',
                    boxShadow: '0 4px 12px rgba(30, 64, 175, 0.3)',
                  }
                }}
              >
                Add Camera
              </Button>
            </Box>
          </Box>

          {/* Enhanced View Mode Toggle */}
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
            <Box display="flex" gap={1}>
              <Button
                variant={viewMode === 'grid' ? 'contained' : 'outlined'}
                startIcon={<GridViewIcon />}
                onClick={() => setViewMode('grid')}
                sx={{
                  ...(viewMode === 'grid' && {
                    background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                    color: '#FFFFFF',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
                      color: '#FFFFFF',
                    }
                  }),
                  ...(viewMode !== 'grid' && {
                    borderColor: '#64748B',
                    color: '#E2E8F0',
                    '&:hover': {
                      borderColor: '#2563EB',
                      color: '#2563EB',
                    }
                  })
                }}
              >
                Grid View
              </Button>
              <Button
                variant={viewMode === 'table' ? 'contained' : 'outlined'}
                startIcon={<ViewListIcon />}
                onClick={() => setViewMode('table')}
                sx={{
                  ...(viewMode === 'table' && {
                    background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                    color: '#FFFFFF',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
                      color: '#FFFFFF',
                    }
                  }),
                  ...(viewMode !== 'table' && {
                    borderColor: '#64748B',
                    color: '#E2E8F0',
                    '&:hover': {
                      borderColor: '#2563EB',
                      color: '#2563EB',
                    }
                  })
                }}
              >
                Table View
              </Button>
            </Box>
            
            <FormControlLabel
              control={
                <Switch
                  checked={showLivePreview}
                  onChange={(e) => setShowLivePreview(e.target.checked)}
                  sx={{
                    '& .MuiSwitch-switchBase.Mui-checked': {
                      color: '#3B82F6',
                      '&:hover': {
                        backgroundColor: 'rgba(59, 130, 246, 0.08)',
                      },
                    },
                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': {
                      backgroundColor: '#3B82F6',
                    },
                  }}
                />
              }
              label={
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  Live Preview
                </Typography>
              }
            />
          </Box>

          {/* Enhanced Error Display */}
          {error && (
            <Alert 
              severity="error" 
              sx={{ 
                mb: 3,
                borderRadius: '8px',
                '& .MuiAlert-icon': {
                  color: '#DC2626',
                }
              }}
            >
              {error}
            </Alert>
          )}

          {/* Enhanced Loading State */}
          {loading && (
            <Box display="flex" justifyContent="center" alignItems="center" p={6}>
              <Box textAlign="center">
                <CircularProgress 
                  size={60}
                  sx={{ 
                    color: '#3B82F6',
                    mb: 2
                  }}
                />
                <Typography variant="h6" color="text.secondary">
                  Loading cameras...
                </Typography>
              </Box>
            </Box>
          )}

          {/* Enhanced Camera Grid/Table */}
          {!loading && viewMode === 'grid' && (
            <Zoom in={true} timeout={600}>
              <Box>
                {renderGridView()}
              </Box>
            </Zoom>
          )}
          
          {!loading && viewMode === 'table' && (
            <Slide direction="up" in={true} timeout={600}>
              <Box>
                {renderTableView()}
              </Box>
            </Slide>
          )}

          {/* Enhanced Fullscreen View */}
          {renderFullscreenView()}

          {/* Enhanced Camera View Dialog */}
          {renderCameraView()}

          {/* Enhanced Add Camera Dialog */}
          <Dialog 
            open={openAddDialog} 
            onClose={() => setOpenAddDialog(false)} 
            maxWidth="md" 
            fullWidth
            PaperProps={{
              sx: {
                background: 'linear-gradient(145deg,rgb(164, 173, 189) 0%, #334155 100%)',
                border: '1px solid #475569',
                borderRadius: '16px',
              }
            }}
          >
            <DialogTitle sx={{ 
              background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
              color: 'white',
              fontWeight: 600
            }}>
              Add New Camera
            </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Camera Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                required
              />
            </Grid>
                <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                    label="IP Address"
                    name="ipAddress"
                    value={formData.ipAddress}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Camera Type</InputLabel>
                <Select
                      name="cameraType"
                      value={formData.cameraType}
                  label="Camera Type"
                  onChange={handleInputChange}
                >
                  <MenuItem value="webcam">Web Camera</MenuItem>
                  <MenuItem value="ipcam">IP Camera</MenuItem>
                  <MenuItem value="rtsp">RTSP Stream</MenuItem>
                  <MenuItem value="ptz_camera">PTZ Camera</MenuItem>
                </Select>
              </FormControl>
            </Grid>
                <Grid item xs={12}>
                <TextField
                  fullWidth
                    label="Description"
                    name="description"
                    value={formData.description}
                  onChange={handleInputChange}
                    multiline
                    rows={3}
                  />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
              <Button 
                onClick={() => setOpenAddDialog(false)}
                sx={{ color: '#64748B' }}
              >
                Cancel
              </Button>
          <Button
            onClick={createCamera}
            variant="contained"
                sx={{
                  background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                  color: '#FFFFFF',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
                    color: '#FFFFFF',
                  }
                }}
              >
                Add Camera
          </Button>
        </DialogActions>
      </Dialog>

          {/* Enhanced Edit Camera Dialog */}
          <Dialog 
            open={openEditDialog} 
            onClose={() => setOpenEditDialog(false)} 
            maxWidth="md" 
            fullWidth
            PaperProps={{
              sx: {
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '16px',
              }
            }}
          >
            <DialogTitle sx={{ 
              background: 'linear-gradient(135deg, #FF6B35 0%, #E64A19 100%)',
              color: 'white',
              fontWeight: 600
            }}>
              Edit Camera
            </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Camera Name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Location"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                required
              />
            </Grid>
                <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                    label="IP Address"
                    name="ipAddress"
                    value={formData.ipAddress}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Camera Type</InputLabel>
                <Select
                      name="cameraType"
                      value={formData.cameraType}
                  label="Camera Type"
                  onChange={handleInputChange}
                >
                  <MenuItem value="webcam">Web Camera</MenuItem>
                  <MenuItem value="ipcam">IP Camera</MenuItem>
                  <MenuItem value="rtsp">RTSP Stream</MenuItem>
                  <MenuItem value="ptz_camera">PTZ Camera</MenuItem>
                </Select>
              </FormControl>
            </Grid>
                <Grid item xs={12}>
                <TextField
                  fullWidth
                    label="Description"
                    name="description"
                    value={formData.description}
                  onChange={handleInputChange}
                    multiline
                    rows={3}
                />
              </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
              <Button 
                onClick={() => setOpenEditDialog(false)}
                sx={{ color: '#64748B' }}
              >
                Cancel
              </Button>
          <Button
            onClick={updateCamera}
            variant="contained"
                sx={{
                  background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                  color: '#FFFFFF',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                    color: '#FFFFFF',
                  }
                }}
          >
                Update Camera
          </Button>
        </DialogActions>
      </Dialog>

          {/* Enhanced Delete Camera Dialog */}
          <Dialog 
            open={openDeleteDialog} 
            onClose={() => setOpenDeleteDialog(false)}
            PaperProps={{
              sx: {
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '16px',
              }
            }}
          >
            <DialogTitle sx={{ 
              background: 'linear-gradient(135deg, #F44336 0%, #D32F2F 100%)',
              color: 'white',
              fontWeight: 600
            }}>
              Delete Camera
            </DialogTitle>
        <DialogContent>
              <DialogContentText sx={{ color: '#334155', mt: 2 }}>
                Are you sure you want to delete "{selectedCamera?.name}"? This action cannot be undone.
              </DialogContentText>
        </DialogContent>
        <DialogActions>
              <Button 
                onClick={() => setOpenDeleteDialog(false)}
                sx={{ color: '#64748B' }}
              >
                Cancel
              </Button>
          <Button
            onClick={deleteCamera}
            color="error"
                variant="contained"
                sx={{
                  background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
                  color: '#FFFFFF',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                    color: '#FFFFFF',
                  }
                }}
              >
                Delete
          </Button>
        </DialogActions>
      </Dialog>

          {/* Enhanced Filter Dialog */}
          <Dialog 
            open={openFilterDialog} 
            onClose={() => setOpenFilterDialog(false)} 
            maxWidth="sm" 
            fullWidth
            PaperProps={{
              sx: {
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '16px',
              }
            }}
          >
            <DialogTitle sx={{ 
              background: 'linear-gradient(135deg, #4CAF50 0%, #388E3C 100%)',
              color: 'white',
              fontWeight: 600
            }}>
              Filter Cameras
            </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Location"
                name="location"
                value={filters.location}
                onChange={handleFilterChange}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Camera Type</InputLabel>
                <Select
                  name="type"
                  value={filters.type}
                  label="Camera Type"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="">All Types</MenuItem>
                  <MenuItem value="webcam">Web Camera</MenuItem>
                  <MenuItem value="ipcam">IP Camera</MenuItem>
                  <MenuItem value="rtsp">RTSP Stream</MenuItem>
                  <MenuItem value="ptz_camera">PTZ Camera</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={filters.status}
                  label="Status"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="">All Statuses</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="maintenance">Maintenance</MenuItem>
                  <MenuItem value="error">Error</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Sort By</InputLabel>
                <Select
                  name="sortBy"
                  value={filters.sortBy}
                  label="Sort By"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="name">Name</MenuItem>
                  <MenuItem value="location">Location</MenuItem>
                  <MenuItem value="type">Type</MenuItem>
                  <MenuItem value="status">Status</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Sort Order</InputLabel>
                <Select
                  name="sortOrder"
                  value={filters.sortOrder}
                  label="Sort Order"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="asc">Ascending</MenuItem>
                  <MenuItem value="desc">Descending</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
              <Button 
                onClick={resetFilters}
                sx={{ color: '#64748B' }}
              >
                Reset Filters
              </Button>
          <Button 
            onClick={() => setOpenFilterDialog(false)}
            variant="contained"
                sx={{
                  background: 'linear-gradient(135deg, #4CAF50 0%, #388E3C 100%)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #81C784 0%, #4CAF50 100%)',
                  }
                }}
          >
            Apply Filters
          </Button>
        </DialogActions>
      </Dialog>

          {/* Enhanced Notification Snackbar */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            TransitionComponent={Slide}
      >
        <Alert 
          onClose={handleCloseNotification} 
          severity={notification.severity} 
              sx={{ 
                width: '100%',
                borderRadius: '8px',
                fontWeight: 600
              }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
        </Paper>
      </Fade>
    </Container>
  );
};

export default CameraManagement; 