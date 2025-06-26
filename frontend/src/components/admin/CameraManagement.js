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
  CardMedia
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
  Warning as WarningIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../WebcamProcessor';
import './CameraManagement.css';

// Add CSS animation keyframes
const pulseAnimation = `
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
`;

// Inject CSS animation
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = pulseAnimation;
  document.head.appendChild(style);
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
  const [showLivePreview, setShowLivePreview] = useState(true); // Enable live previews by default
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [motionDetected, setMotionDetected] = useState({});
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    description: '',
    type: 'webcam',
    ipAddress: '',
    streamConfig: {
      protocol: 'rtsp',
      username: '',
      password: '',
      port: '554',
      path: '/stream'
    },
    recordingSettings: {
      enabled: true,
      retentionDays: 30,
      motionOnly: false
    },
    motionDetection: {
      enabled: true,
      sensitivity: 50
    },
    status: 'active'
  });
  
  // Filter state
  const [filters, setFilters] = useState({
    location: '',
    type: '',
    status: '',
    sortBy: 'name',
    sortOrder: 'asc'
  });
  
  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Notification state
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'success'
  });

  // Fetch cameras on initial load and when filters change
  useEffect(() => {
    fetchCameras();
  }, [filters]);

  // Fetch cameras from the API
  const fetchCameras = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Build query parameters
      let queryParams = new URLSearchParams();
      if (filters.location) queryParams.append('location', filters.location);
      if (filters.type) queryParams.append('type', filters.type);
      if (filters.status) queryParams.append('status', filters.status);
      if (filters.sortBy) {
        queryParams.append('sortBy', filters.sortBy);
        queryParams.append('order', filters.sortOrder);
      }
      
      const response = await axios.get(`/api/camera-management?${queryParams}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      setCameras(response.data.data);
    } catch (err) {
      console.error('Error fetching cameras:', err);
      setError('Error fetching cameras. Please try again later.');
      showNotification('Error fetching cameras: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Handle nested form input changes (streamConfig, recordingSettings, etc.)
  const handleNestedInputChange = (category, name, value) => {
    setFormData({
      ...formData,
      [category]: {
        ...formData[category],
        [name]: value
      }
    });
  };

  // Handle filter changes
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters({
      ...filters,
      [name]: value
    });
  };
  
  // Reset filters
  const resetFilters = () => {
    setFilters({
      location: '',
      type: '',
      status: '',
      sortBy: 'name',
      sortOrder: 'asc'
    });
    setOpenFilterDialog(false);
  };

  // Handle pagination changes
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Create a new camera
  const createCamera = async () => {
    try {
      // Validate form
      if (!formData.name || !formData.location || !formData.type) {
        showNotification('Name, location, and type are required', 'error');
        return;
      }
      
      setLoading(true);
      const response = await axios.post('/api/camera-management', formData, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('Camera created successfully', 'success');
      fetchCameras();
      setOpenAddDialog(false);
      resetFormData();
    } catch (err) {
      console.error('Error creating camera:', err);
      showNotification('Error creating camera: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Update an existing camera
  const updateCamera = async () => {
    try {
      if (!selectedCamera) return;
      
      setLoading(true);
      
      const response = await axios.put(`/api/camera-management/${selectedCamera._id}`, formData, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('Camera updated successfully', 'success');
      fetchCameras();
      setOpenEditDialog(false);
    } catch (err) {
      console.error('Error updating camera:', err);
      showNotification('Error updating camera: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Delete a camera
  const deleteCamera = async () => {
    try {
      if (!selectedCamera) return;
      
      setLoading(true);
      const response = await axios.delete(`/api/camera-management/${selectedCamera._id}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('Camera deleted successfully', 'success');
      fetchCameras();
      setOpenDeleteDialog(false);
      setSelectedCamera(null);
    } catch (err) {
      console.error('Error deleting camera:', err);
      showNotification('Error deleting camera: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Reset form data
  const resetFormData = () => {
    setFormData({
      name: '',
      location: '',
      description: '',
      type: 'webcam',
      ipAddress: '',
      streamConfig: {
        protocol: 'rtsp',
        username: '',
        password: '',
        port: '554',
        path: '/stream'
      },
      recordingSettings: {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: {
        enabled: true,
        sensitivity: 50
      },
      status: 'active'
    });
  };

  // Open the edit dialog and populate form data
  const handleEditCamera = (camera) => {
    setSelectedCamera(camera);
    setFormData({
      name: camera.name,
      location: camera.location,
      description: camera.description || '',
      type: camera.type,
      ipAddress: camera.ipAddress || '',
      streamConfig: camera.streamConfig || {
        protocol: 'rtsp',
        username: '',
        password: '',
        port: '554',
        path: '/stream'
      },
      recordingSettings: camera.recordingSettings || {
        enabled: true,
        retentionDays: 30,
        motionOnly: false
      },
      motionDetection: camera.motionDetection || {
        enabled: true,
        sensitivity: 50
      },
      status: camera.status || 'active'
    });
    setOpenEditDialog(true);
  };

  // Open the delete dialog
  const handleDeleteCamera = (camera) => {
    setSelectedCamera(camera);
    setOpenDeleteDialog(true);
  };

  // Show notification
  const showNotification = (message, severity = 'success') => {
    setNotification({
      open: true,
      message,
      severity
    });
  };

  // Close notification
  const handleCloseNotification = () => {
    setNotification({
      ...notification,
      open: false
    });
  };

  // Get status chip color
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'default';
      case 'maintenance': return 'warning';
      case 'error': return 'error';
      default: return 'default';
    }
  };

  // Get camera type display name
  const getCameraTypeDisplayName = (type) => {
    switch (type) {
      case 'webcam': return 'Web Camera';
      case 'ipcam': return 'IP Camera';
      case 'rtsp': return 'RTSP Stream';
      case 'ptz_camera': return 'PTZ Camera';
      default: return type;
    }
  };

  // Handle camera view selection
  const handleCameraView = (camera) => {
    setSelectedCamera(camera);
    setFullscreenCamera(camera);
  };

  // Handle fullscreen toggle
  const handleFullscreenToggle = (camera) => {
    if (fullscreenCamera && fullscreenCamera._id === camera._id) {
      setFullscreenCamera(null);
    } else {
      setFullscreenCamera(camera);
    }
  };

  // Handle motion detection
  const handleMotionDetected = (cameraId, data) => {
    setMotionDetected(prev => ({
      ...prev,
      [cameraId]: {
        detected: true,
        timestamp: new Date(),
        data
      }
    }));

    // Clear motion detection after 5 seconds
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

  // Render grid view
  const renderGridView = () => (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Camera Management</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <FormControlLabel
            control={
              <Switch
                checked={showLivePreview}
                onChange={(e) => setShowLivePreview(e.target.checked)}
                color="primary"
              />
            }
            label="Enable Live Previews"
          />
          <Tooltip title="Table View">
            <IconButton color="primary" onClick={() => setViewMode('table')}>
              <ViewListIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Filter cameras">
            <IconButton color="primary" onClick={() => setOpenFilterDialog(true)}>
              <FilterListIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Refresh cameras">
            <IconButton color="primary" onClick={fetchCameras}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={() => setOpenAddDialog(true)}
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
                border: motionDetected[camera._id]?.detected ? '2px solid red' : 'none',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'scale(1.02)',
                  boxShadow: 3
                }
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
                  alignItems: 'center',
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                  borderRadius: 2,
                  px: 1,
                  py: 0.5
                }}
              >
                <CircleIcon 
                  sx={{ 
                    fontSize: 12, 
                    mr: 0.5, 
                    color: camera.status === 'active' ? '#4caf50' : '#f44336'
                  }} 
                />
                <Typography variant="caption" sx={{ color: 'white', fontWeight: 'bold' }}>
                  {camera.status === 'active' ? 'Online' : 'Offline'}
                </Typography>
              </Box>
              
              {/* Camera Preview */}
              <Box 
                sx={{ 
                  position: 'relative', 
                  height: 200, 
                  backgroundColor: '#000',
                  cursor: 'pointer',
                  overflow: 'hidden'
                }}
                onClick={() => handleCameraView(camera)}
              >
                {showLivePreview && camera.status === 'active' ? (
                  <Box sx={{ height: '100%', width: '100%' }}>
                    <WebcamProcessor 
                      cameraId={camera._id}
                      type={camera.cameraType || camera.type || 'webcam'}
                      ipAddress={camera.ipAddress}
                      streamConfig={camera.streamConfig || {}}
                      cameraLocation={camera.location}
                      isPreview={true}
                      onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                      onError={(error) => console.log(`Camera ${camera.name} error:`, error)}
                    />
                  </Box>
                ) : (
                  <Box 
                    sx={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      height: '100%',
                      flexDirection: 'column',
                      color: '#666'
                    }}
                  >
                    <VideocamIcon sx={{ fontSize: 48, mb: 1, opacity: 0.5 }} />
                    <Typography variant="body2" sx={{ opacity: 0.7 }}>
                      {camera.status === 'active' ? 'Click to view' : 'Camera offline'}
                    </Typography>
                  </Box>
                )}
                
                <IconButton 
                  sx={{ 
                    position: 'absolute', 
                    bottom: 8, 
                    right: 8, 
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    color: 'white',
                    '&:hover': {
                      backgroundColor: 'rgba(0,0,0,0.9)'
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCameraView(camera);
                  }}
                >
                  <FullscreenIcon />
                </IconButton>
              </Box>
              
              <CardContent sx={{ flexGrow: 1, pb: 1 }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                  {camera.name}
                </Typography>
                <Typography color="textSecondary" gutterBottom variant="body2">
                  📍 {camera.location}
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                  <Chip 
                    size="small" 
                    label={getCameraTypeDisplayName(camera.type)}
                    color={camera.type === 'webcam' ? 'primary' : 'secondary'}
                    variant="outlined"
                  />
                  <Chip 
                    size="small"
                    label={camera.status.charAt(0).toUpperCase() + camera.status.slice(1)} 
                    color={getStatusColor(camera.status)}
                  />
                </Box>
                {camera.ipAddress && (
                  <Typography color="textSecondary" variant="caption" display="block" sx={{ mt: 1 }}>
                    🌐 {camera.ipAddress}
                  </Typography>
                )}
              </CardContent>
              
              <CardActions sx={{ pt: 0, justifyContent: 'space-between' }}>
                <Button
                  startIcon={<VideocamIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCameraView(camera);
                  }}
                  size="small"
                  variant="contained"
                  color="primary"
                >
                  VIEW
                </Button>
                <Box>
                  <Tooltip title="Edit Camera">
                    <IconButton
                      size="small"
                      color="primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditCamera(camera);
                      }}
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete Camera">
                    <IconButton 
                      size="small" 
                      color="error" 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCamera(camera);
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {cameras.length === 0 && !loading && (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <VideocamIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h5" color="text.secondary" gutterBottom>
            No cameras found
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Add your first camera to start monitoring
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={() => setOpenAddDialog(true)}
          >
            Add Camera
          </Button>
        </Box>
      )}
    </>
  );

  // Render table view (existing table implementation)
  const renderTableView = () => (
    <>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" component="h1">
          Camera Management
        </Typography>
        <Box>
          <Tooltip title="Grid View">
            <IconButton color="primary" onClick={() => setViewMode('grid')}>
              <GridViewIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Filter cameras">
            <IconButton color="primary" onClick={() => setOpenFilterDialog(true)}>
              <FilterListIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Refresh cameras">
            <IconButton color="primary" onClick={fetchCameras}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={() => setOpenAddDialog(true)}
          >
            Add Camera
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>IP Address</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && cameras.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">Loading cameras...</TableCell>
              </TableRow>
            ) : cameras.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">No cameras found</TableCell>
              </TableRow>
            ) :
              (rowsPerPage > 0
                ? cameras.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : cameras
              ).map((camera) => (
                <TableRow key={camera._id}>
                  <TableCell>{camera.name}</TableCell>
                  <TableCell>{camera.location}</TableCell>
                  <TableCell>{getCameraTypeDisplayName(camera.type)}</TableCell>
                  <TableCell>{camera.ipAddress || '-'}</TableCell>
                  <TableCell>
                    <Chip 
                      size="small"
                      label={camera.status.charAt(0).toUpperCase() + camera.status.slice(1)} 
                      color={getStatusColor(camera.status)}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Camera">
                      <IconButton size="small" onClick={() => handleCameraView(camera)}>
                        <VideocamIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit Camera">
                      <IconButton size="small" onClick={() => handleEditCamera(camera)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete Camera">
                      <IconButton 
                        size="small" 
                        color="error" 
                        onClick={() => handleDeleteCamera(camera)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            }
          </TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, { label: 'All', value: -1 }]}
          component="div"
          count={cameras.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </TableContainer>
    </>
  );

  // Render fullscreen camera view
  const renderFullscreenView = () => (
    <Dialog
      open={!!fullscreenCamera}
      onClose={() => setFullscreenCamera(null)}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: {
          height: '90vh',
          maxHeight: '90vh'
        }
      }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h6">
            {fullscreenCamera?.name} - {fullscreenCamera?.location}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {getCameraTypeDisplayName(fullscreenCamera?.type)} • {fullscreenCamera?.ipAddress || 'Local'}
          </Typography>
        </Box>
        <Box>
          <Chip 
            size="small"
            label={fullscreenCamera?.status === 'active' ? 'Online' : 'Offline'}
            color={fullscreenCamera?.status === 'active' ? 'success' : 'error'}
            icon={<CircleIcon />}
          />
        </Box>
      </DialogTitle>
      <DialogContent sx={{ p: 0, height: '100%' }}>
        <Box sx={{ height: '100%', backgroundColor: '#000' }}>
          {fullscreenCamera && (
            <WebcamProcessor 
              cameraId={fullscreenCamera._id}
              type={fullscreenCamera.type || 'webcam'}
              ipAddress={fullscreenCamera.ipAddress}
              streamConfig={fullscreenCamera.streamConfig || {}}
              cameraLocation={fullscreenCamera.location}
              isFullscreen={true}
              onMotionDetected={(data) => handleMotionDetected(fullscreenCamera._id, data)}
              onError={(error) => console.log(`Camera ${fullscreenCamera.name} error:`, error)}
            />
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => handleEditCamera(fullscreenCamera)} startIcon={<EditIcon />}>
          Edit Camera
        </Button>
        <Button onClick={() => setFullscreenCamera(null)}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );

  return (
    <Container maxWidth="xl">
      <Box mb={4}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {viewMode === 'grid' ? renderGridView() : renderTableView()}
      </Box>

      {renderFullscreenView()}

      {/* Add Camera Dialog */}
      <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add New Camera</DialogTitle>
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
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                multiline
                rows={2}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Camera Type</InputLabel>
                <Select
                  name="type"
                  value={formData.type}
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
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={formData.status}
                  label="Status"
                  onChange={handleInputChange}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="maintenance">Maintenance</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {formData.type !== 'webcam' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="IP Address"
                  name="ipAddress"
                  value={formData.ipAddress}
                  onChange={handleInputChange}
                />
              </Grid>
            )}
            {formData.type === 'rtsp' && (
              <>
                <Grid item xs={12}>
                  <Typography variant="subtitle2" gutterBottom>
                    Stream Configuration
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Username"
                    name="username"
                    value={formData.streamConfig.username}
                    onChange={(e) => handleNestedInputChange('streamConfig', 'username', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Password"
                    name="password"
                    type="password"
                    value={formData.streamConfig.password}
                    onChange={(e) => handleNestedInputChange('streamConfig', 'password', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Port"
                    name="port"
                    value={formData.streamConfig.port}
                    onChange={(e) => handleNestedInputChange('streamConfig', 'port', e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Path"
                    name="path"
                    value={formData.streamConfig.path}
                    onChange={(e) => handleNestedInputChange('streamConfig', 'path', e.target.value)}
                  />
                </Grid>
              </>
            )}
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                Motion Detection
              </Typography>
              <FormGroup row>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.motionDetection.enabled}
                      onChange={(e) => handleNestedInputChange(
                        'motionDetection', 'enabled', e.target.checked
                      )}
                      name="enabled"
                    />
                  }
                  label="Enable Motion Detection"
                />
              </FormGroup>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAddDialog(false)}>Cancel</Button>
          <Button
            onClick={createCamera}
            variant="contained"
            color="primary"
            disabled={loading}
          >
            {loading ? 'Creating...' : 'Create Camera'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Camera Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Edit Camera</DialogTitle>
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
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                multiline
                rows={2}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Camera Type</InputLabel>
                <Select
                  name="type"
                  value={formData.type}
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
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={formData.status}
                  label="Status"
                  onChange={handleInputChange}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="maintenance">Maintenance</MenuItem>
                  <MenuItem value="error">Error</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            {formData.type !== 'webcam' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="IP Address"
                  name="ipAddress"
                  value={formData.ipAddress}
                  onChange={handleInputChange}
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEditDialog(false)}>Cancel</Button>
          <Button
            onClick={updateCamera}
            variant="contained"
            color="primary"
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Camera Dialog */}
      <Dialog open={openDeleteDialog} onClose={() => setOpenDeleteDialog(false)}>
        <DialogTitle>Delete Camera</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete camera <strong>{selectedCamera?.name}</strong>?
            This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDeleteDialog(false)}>Cancel</Button>
          <Button
            onClick={deleteCamera}
            variant="contained"
            color="error"
            disabled={loading}
          >
            {loading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Filter Dialog */}
      <Dialog open={openFilterDialog} onClose={() => setOpenFilterDialog(false)}>
        <DialogTitle>Filter Cameras</DialogTitle>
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
          <Button onClick={resetFilters}>Reset Filters</Button>
          <Button 
            onClick={() => setOpenFilterDialog(false)}
            variant="contained"
            color="primary"
          >
            Apply Filters
          </Button>
        </DialogActions>
      </Dialog>

      {/* Notification Snackbar */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseNotification} 
          severity={notification.severity} 
          sx={{ width: '100%' }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default CameraManagement; 