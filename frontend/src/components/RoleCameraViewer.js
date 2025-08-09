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
  Grid,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  Chip,
  Snackbar,
  Alert,
  Card,
  CardContent,
  CardActions,
  CardMedia,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Switch,
  FormControlLabel,
  Tabs,
  Tab,
  Badge
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  FilterList as FilterListIcon,
  Videocam as VideocamIcon,
  Settings as SettingsIcon,
  ViewList as ViewListIcon,
  GridView as GridViewIcon,
  Fullscreen as FullscreenIcon,
  Circle as CircleIcon,
  Warning as WarningIcon,
  VideoCall as VideoCallIcon,
  Stop as StopIcon,
  PlayArrow as PlayArrowIcon,
  Edit as EditIcon,
  Add as AddIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from './WebcamProcessor';
import PTZControls from './PTZControls';
import CameraZoneEditor from './CameraZoneEditor';
import { useUser } from '../contexts/UserContext';

// Role-based permission helper
const getPermissions = (role) => {
  const permissions = {
    admin: {
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canManage: true,
      canViewAll: true,
      canRecord: true,
      canControlPTZ: true,
      canEditZones: true,
      canViewSettings: true
    },
    security_officer: {
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManage: false,
      canViewAll: false,
      canRecord: true,
      canControlPTZ: true,
      canEditZones: false,
      canViewSettings: true
    },
    operator: {
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManage: false,
      canViewAll: false,
      canRecord: true,
      canControlPTZ: true,
      canEditZones: false,
      canViewSettings: false
    },
    gatekeeper: {
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManage: false,
      canViewAll: false,
      canRecord: true,
      canControlPTZ: true,
      canEditZones: false,
      canViewSettings: false
    },
    viewer: {
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManage: false,
      canViewAll: false,
      canRecord: false,
      canControlPTZ: false,
      canEditZones: false,
      canViewSettings: false
    }
  };
  
  return permissions[role] || permissions.viewer;
};

const RoleCameraViewer = () => {
  const { user } = useUser();
  const permissions = getPermissions(user?.role || 'viewer');
  
  // State
  const [cameras, setCameras] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // View states
  const [viewMode, setViewMode] = useState('grid'); // 'grid', 'table', or 'detail'
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [motionDetected, setMotionDetected] = useState({});
  const [recordingStatus, setRecordingStatus] = useState({});
  
  // Filter state
  const [filters, setFilters] = useState({
    location: '',
    type: '',
    status: '',
    sortBy: 'name',
    sortOrder: 'asc'
  });
  const [showFilters, setShowFilters] = useState(false);
  
  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Notification state
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'success'
  });
  
  // Tabs for detailed view
  const [tabValue, setTabValue] = useState(0);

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
      
      // Use different endpoints based on role
      const endpoint = permissions.canViewAll 
        ? `/api/camera-management?${queryParams}`
        : `/api/camera-management/assigned?${queryParams}`;
      
      const response = await axios.get(endpoint, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Handle different response formats
      const cameraData = response.data.data || response.data;
      setCameras(Array.isArray(cameraData) ? cameraData : []);
      
    } catch (err) {
      console.error('Error fetching cameras:', err);
      setError('Error fetching cameras. Please try again later.');
      showNotification('Error fetching cameras: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle motion detection
  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    setMotionDetected(prev => ({
      ...prev,
      [cameraId]: { detected: true, timestamp: new Date(), data }
    }));
    
    // Clear motion detection after 5 seconds
    setTimeout(() => {
      setMotionDetected(prev => ({
        ...prev,
        [cameraId]: { detected: false }
      }));
    }, 5000);
  };

  // Handle recording controls
  const handleRecordingStart = (cameraId) => {
    if (!permissions.canRecord) {
      showNotification('You do not have permission to start recording', 'error');
      return;
    }
    
    console.log('Recording started on:', cameraId);
    setRecordingStatus(prev => ({
      ...prev,
      [cameraId]: { recording: true, startTime: new Date() }
    }));
    showNotification('Recording started', 'success');
  };
  
  const handleRecordingStop = (cameraId, data) => {
    console.log('Recording stopped:', data);
    setRecordingStatus(prev => ({
      ...prev,
      [cameraId]: { recording: false, duration: data?.duration }
    }));
    showNotification('Recording stopped', 'info');
  };

  // Handle camera selection
  const handleCameraSelect = (camera) => {
    setSelectedCamera(camera);
    setViewMode('detail');
    setTabValue(0);
  };
  
  const handleBackToGrid = () => {
    setSelectedCamera(null);
    setViewMode('grid');
  };

  // Handle fullscreen toggle
  const handleFullscreenToggle = (camera) => {
    if (fullscreenCamera && fullscreenCamera._id === camera._id) {
      setFullscreenCamera(null);
    } else {
      setFullscreenCamera(camera);
    }
  };

  // Filter handlers
  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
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

  // Pagination handlers
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Notification helper
  const showNotification = (message, severity = 'success') => {
    setNotification({
      open: true,
      message,
      severity
    });
  };

  const handleCloseNotification = () => {
    setNotification(prev => ({
      ...prev,
      open: false
    }));
  };

  // Status color helper
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'default';
      case 'maintenance': return 'warning';
      case 'error': return 'error';
      default: return 'default';
    }
  };

  // Camera type display helper
  const getCameraTypeDisplayName = (type) => {
    switch (type) {
      case 'webcam': return 'Webcam';
      case 'ipcam': return 'IP Camera';
      case 'rtsp': return 'RTSP Stream';
      case 'ptz_camera': return 'PTZ Camera';
      default: return type;
    }
  };

  // Tab change handler
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  // Render grid view
  const renderGridView = () => (
    <Grid container spacing={3}>
      {cameras.length === 0 ? (
        <Grid item xs={12}>
          <Alert severity="info">
            {loading ? 'Loading cameras...' : 'No cameras available. Contact your administrator for camera access.'}
          </Alert>
        </Grid>
      ) : (
        cameras.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map(camera => (
          <Grid item xs={12} md={6} lg={4} key={camera._id}>
            <Card sx={{ 
              height: '100%', 
              display: 'flex', 
              flexDirection: 'column',
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              overflow: 'hidden',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
              }
            }}>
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
                    onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                    onRecordingStart={() => handleRecordingStart(camera._id)}
                    onRecordingStop={(data) => handleRecordingStop(camera._id, data)}
                    showControls={false}
                    height={200}
                  />
                ) : (
                  <Box sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#edf2f7'
                  }}>
                    <VideocamIcon sx={{ fontSize: 48, color: '#a0aec0' }} />
                  </Box>
                )}
                
                {/* Status indicators */}
                <Box sx={{ position: 'absolute', top: 8, left: 8 }}>
                  <Chip
                    size="small"
                    label={camera.status}
                    color={getStatusColor(camera.status)}
                    sx={{ mb: 1 }}
                  />
                </Box>
                
                <Box sx={{ position: 'absolute', top: 8, right: 8 }}>
                  {motionDetected[camera._id]?.detected && (
                    <Chip
                      size="small"
                      label="Motion"
                      color="error"
                      icon={<WarningIcon />}
                      sx={{ 
                        animation: 'pulse 1s infinite',
                        mb: 1
                      }}
                    />
                  )}
                  {recordingStatus[camera._id]?.recording && (
                    <Chip
                      size="small"
                      label="REC"
                      color="error"
                      icon={<CircleIcon />}
                      sx={{ 
                        animation: 'pulse 1s infinite'
                      }}
                    />
                  )}
                </Box>
              </CardMedia>
              
              <CardContent sx={{ flexGrow: 1, p: 2 }}>
                <Typography gutterBottom variant="h6" component="h2" sx={{ fontWeight: 600, color: '#1a202c' }}>
                  {camera.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom sx={{ color: '#4a5568' }}>
                  {camera.location}
                </Typography>
                <Typography variant="caption" display="block" sx={{ color: '#64748b' }}>
                  Type: {getCameraTypeDisplayName(camera.type)}
                </Typography>
                {camera.description && (
                  <Typography variant="caption" display="block" sx={{ mt: 1, color: '#64748b' }}>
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
                <Button
                  size="small"
                  startIcon={<VideoCallIcon />}
                  onClick={() => handleCameraSelect(camera)}
                  sx={{ color: '#3182ce', fontWeight: 600 }}
                >
                  View Details
                </Button>
                <IconButton
                  size="small"
                  onClick={() => handleFullscreenToggle(camera)}
                  title="Fullscreen"
                  sx={{ color: '#4a5568' }}
                >
                  <FullscreenIcon />
                </IconButton>
                {permissions.canRecord && (
                  <IconButton
                    size="small"
                    onClick={() => recordingStatus[camera._id]?.recording 
                      ? handleRecordingStop(camera._id) 
                      : handleRecordingStart(camera._id)
                    }
                    title={recordingStatus[camera._id]?.recording ? 'Stop Recording' : 'Start Recording'}
                    color={recordingStatus[camera._id]?.recording ? 'error' : 'default'}
                    sx={{ color: recordingStatus[camera._id]?.recording ? '#e53e3e' : '#4a5568' }}
                  >
                    {recordingStatus[camera._id]?.recording ? <StopIcon /> : <PlayArrowIcon />}
                  </IconButton>
                )}
              </CardActions>
            </Card>
          </Grid>
        ))
      )}
    </Grid>
  );

  // Render table view
  const renderTableView = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Camera</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>Type</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {cameras.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map(camera => (
            <TableRow key={camera._id}>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <VideocamIcon sx={{ mr: 1 }} />
                  <Box>
                    <Typography variant="body2" fontWeight="medium">
                      {camera.name}
                    </Typography>
                    {camera.description && (
                      <Typography variant="caption" color="text.secondary">
                        {camera.description}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </TableCell>
              <TableCell>{camera.location}</TableCell>
              <TableCell>{getCameraTypeDisplayName(camera.type)}</TableCell>
              <TableCell>
                <Chip
                  size="small"
                  label={camera.status}
                  color={getStatusColor(camera.status)}
                />
                {motionDetected[camera._id]?.detected && (
                  <Chip
                    size="small"
                    label="Motion"
                    color="error"
                    icon={<WarningIcon />}
                    sx={{ ml: 1, animation: 'pulse 1s infinite' }}
                  />
                )}
                {recordingStatus[camera._id]?.recording && (
                  <Chip
                    size="small"
                    label="REC"
                    color="error"
                    icon={<CircleIcon />}
                    sx={{ ml: 1, animation: 'pulse 1s infinite' }}
                  />
                )}
              </TableCell>
              <TableCell>
                <Button
                  size="small"
                  startIcon={<VideoCallIcon />}
                  onClick={() => handleCameraSelect(camera)}
                  sx={{ mr: 1 }}
                >
                  View
                </Button>
                <IconButton
                  size="small"
                  onClick={() => handleFullscreenToggle(camera)}
                  title="Fullscreen"
                >
                  <FullscreenIcon />
                </IconButton>
                {permissions.canRecord && (
                  <IconButton
                    size="small"
                    onClick={() => recordingStatus[camera._id]?.recording 
                      ? handleRecordingStop(camera._id) 
                      : handleRecordingStart(camera._id)
                    }
                    title={recordingStatus[camera._id]?.recording ? 'Stop Recording' : 'Start Recording'}
                    color={recordingStatus[camera._id]?.recording ? 'error' : 'default'}
                  >
                    {recordingStatus[camera._id]?.recording ? <StopIcon /> : <PlayArrowIcon />}
                  </IconButton>
                )}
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

  // Render detailed view
  const renderDetailView = () => {
    if (!selectedCamera) return null;

    return (
      <Box>
        <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button onClick={handleBackToGrid} startIcon={<ViewListIcon />}>
            Back to Cameras
          </Button>
          <Typography variant="h5">
            {selectedCamera.name} - {selectedCamera.location}
          </Typography>
          <Box>
            <Chip
              label={selectedCamera.status}
              color={getStatusColor(selectedCamera.status)}
              sx={{ mr: 1 }}
            />
            {motionDetected[selectedCamera._id]?.detected && (
              <Chip
                label="Motion Detected"
                color="error"
                icon={<WarningIcon />}
                sx={{ animation: 'pulse 1s infinite' }}
              />
            )}
          </Box>
        </Box>

        <Paper sx={{ mb: 2 }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab label="Live View" />
            {permissions.canControlPTZ && selectedCamera.ptz?.enabled && (
              <Tab label="PTZ Controls" />
            )}
            {permissions.canEditZones && (
              <Tab label="Zone Editor" />
            )}
            {permissions.canViewSettings && (
              <Tab label="Settings" />
            )}
          </Tabs>
        </Paper>

        {/* Tab content */}
        {tabValue === 0 && (
          <Paper sx={{ p: 2 }}>
            <WebcamProcessor
              cameraId={selectedCamera._id}
              onMotionDetected={(data) => handleMotionDetected(selectedCamera._id, data)}
              onRecordingStart={() => handleRecordingStart(selectedCamera._id)}
              onRecordingStop={(data) => handleRecordingStop(selectedCamera._id, data)}
              showControls={permissions.canRecord}
              height={400}
            />
          </Paper>
        )}

        {tabValue === 1 && permissions.canControlPTZ && selectedCamera.ptz?.enabled && (
          <Paper sx={{ p: 2 }}>
            <PTZControls cameraId={selectedCamera._id} />
          </Paper>
        )}

        {tabValue === 2 && permissions.canEditZones && (
          <Paper sx={{ p: 2 }}>
            <CameraZoneEditor
              cameraId={selectedCamera._id}
              onZonesUpdated={(zones) => {
                // Update camera zones
                setSelectedCamera(prev => ({
                  ...prev,
                  zones
                }));
              }}
            />
          </Paper>
        )}

        {tabValue === 3 && permissions.canViewSettings && (
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>Camera Information</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Typography variant="body2" color="text.secondary">Camera Type</Typography>
                <Typography variant="body1">{getCameraTypeDisplayName(selectedCamera.type)}</Typography>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="body2" color="text.secondary">IP Address</Typography>
                <Typography variant="body1">{selectedCamera.ipAddress || 'N/A'}</Typography>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="body2" color="text.secondary">Description</Typography>
                <Typography variant="body1">{selectedCamera.description || 'No description'}</Typography>
              </Grid>
              {selectedCamera.resolution && (
                <Grid item xs={12} md={6}>
                  <Typography variant="body2" color="text.secondary">Resolution</Typography>
                  <Typography variant="body1">
                    {selectedCamera.resolution.width}x{selectedCamera.resolution.height}
                  </Typography>
                </Grid>
              )}
              <Grid item xs={12} md={6}>
                <Typography variant="body2" color="text.secondary">Motion Detection</Typography>
                <Typography variant="body1">
                  {selectedCamera.motionDetection?.enabled ? 'Enabled' : 'Disabled'}
                  {selectedCamera.motionDetection?.sensitivity && 
                    ` (Sensitivity: ${selectedCamera.motionDetection.sensitivity}%)`
                  }
                </Typography>
              </Grid>
            </Grid>
          </Paper>
        )}
      </Box>
    );
  };

  // Render filter dialog
  const renderFilterDialog = () => (
    <Dialog open={showFilters} onClose={() => setShowFilters(false)} maxWidth="sm" fullWidth>
      <DialogTitle>Filter Cameras</DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Location"
              value={filters.location}
              onChange={(e) => handleFilterChange('location', e.target.value)}
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Camera Type</InputLabel>
              <Select
                value={filters.type}
                onChange={(e) => handleFilterChange('type', e.target.value)}
                label="Camera Type"
              >
                <MenuItem value="">All Types</MenuItem>
                <MenuItem value="webcam">Webcam</MenuItem>
                <MenuItem value="ipcam">IP Camera</MenuItem>
                <MenuItem value="rtsp">RTSP Stream</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                label="Status"
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
                <MenuItem value="maintenance">Maintenance</MenuItem>
                <MenuItem value="error">Error</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Sort By</InputLabel>
              <Select
                value={filters.sortBy}
                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                label="Sort By"
              >
                <MenuItem value="name">Name</MenuItem>
                <MenuItem value="location">Location</MenuItem>
                <MenuItem value="type">Type</MenuItem>
                <MenuItem value="status">Status</MenuItem>
                <MenuItem value="createdAt">Date Created</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <FormControlLabel
              control={
                <Switch
                  checked={filters.sortOrder === 'desc'}
                  onChange={(e) => handleFilterChange('sortOrder', e.target.checked ? 'desc' : 'asc')}
                />
              }
              label="Descending Order"
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={resetFilters}>Reset</Button>
        <Button onClick={() => setShowFilters(false)}>Cancel</Button>
        <Button onClick={() => setShowFilters(false)} variant="contained" sx={{ color: '#FFFFFF' }}>Apply</Button>
      </DialogActions>
    </Dialog>
  );

  // Render fullscreen overlay
  const renderFullscreenView = () => {
    if (!fullscreenCamera) return null;

    return (
      <Dialog
        open={true}
        onClose={() => setFullscreenCamera(null)}
        maxWidth="lg"
        fullWidth
        sx={{
          '& .MuiDialog-paper': {
            height: '90vh',
            backgroundColor: 'black'
          }
        }}
      >
        <DialogTitle sx={{ color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">
            {fullscreenCamera.name} - {fullscreenCamera.location}
          </Typography>
          <IconButton onClick={() => setFullscreenCamera(null)} sx={{ color: 'white' }}>
            <FullscreenIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 0, height: '100%' }}>
          <WebcamProcessor
            cameraId={fullscreenCamera._id}
            onMotionDetected={(data) => handleMotionDetected(fullscreenCamera._id, data)}
            onRecordingStart={() => handleRecordingStart(fullscreenCamera._id)}
            onRecordingStop={(data) => handleRecordingStop(fullscreenCamera._id, data)}
            showControls={permissions.canRecord}
            height="100%"
          />
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1">
          Camera System - {user?.role?.replace('_', ' ').toUpperCase() || 'VIEWER'}
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          {cameras.length} camera{cameras.length !== 1 ? 's' : ''} available
        </Typography>
      </Box>

      {/* Controls */}
      {viewMode !== 'detail' && (
        <Box sx={{ mb: 3, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            startIcon={<RefreshIcon />}
            onClick={fetchCameras}
            disabled={loading}
          >
            Refresh
          </Button>
          
          <Button
            startIcon={<FilterListIcon />}
            onClick={() => setShowFilters(true)}
          >
            Filters
          </Button>
          
          <FormControlLabel
            control={
              <Switch
                checked={showLivePreview}
                onChange={(e) => setShowLivePreview(e.target.checked)}
              />
            }
            label="Live Preview"
          />
          
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <IconButton
              onClick={() => setViewMode('grid')}
              color={viewMode === 'grid' ? 'primary' : 'default'}
              title="Grid View"
            >
              <GridViewIcon />
            </IconButton>
            <IconButton
              onClick={() => setViewMode('table')}
              color={viewMode === 'table' ? 'primary' : 'default'}
              title="Table View"
            >
              <ViewListIcon />
            </IconButton>
          </Box>
        </Box>
      )}

      {/* Error display */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Main content */}
      {viewMode === 'grid' && renderGridView()}
      {viewMode === 'table' && renderTableView()}
      {viewMode === 'detail' && renderDetailView()}

      {/* Pagination for grid view */}
      {viewMode === 'grid' && cameras.length > rowsPerPage && (
        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
          <TablePagination
            component="div"
            count={cameras.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[6, 12, 24]}
          />
        </Box>
      )}

      {/* Dialogs */}
      {renderFilterDialog()}
      {renderFullscreenView()}

      {/* Notifications */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseNotification} severity={notification.severity}>
          {notification.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default RoleCameraViewer; 