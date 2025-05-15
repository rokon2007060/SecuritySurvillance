import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Divider,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  IconButton,
  Tooltip as MuiTooltip,
  Drawer
} from '@mui/material';
import {
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  Notifications as NotificationsIcon,
  NotificationsOff as NotificationsOffIcon,
  Settings as SettingsIcon,
  Message as MessageIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import WebcamProcessor from '../components/WebcamProcessor';
import Messaging from '../components/Messaging';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartTooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';
import axios from 'axios';
import { useUser } from '../context/UserContext';

const Dashboard = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [stats, setStats] = useState({
    totalAnomalies: 0,
    activeCameras: 0,
    recentAnomalies: []
  });
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [showAlerts, setShowAlerts] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [selectedCameraType, setSelectedCameraType] = useState('all'); // 'all', 'webcam', 'ipcam'
  const [showMessaging, setShowMessaging] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Get the auth token
        const token = localStorage.getItem('token');
        const headers = { 'x-auth-token': token };

        // Fetch cameras - if admin, get all cameras, otherwise get assigned cameras
        const endpoint = user?.role === 'admin' ? 
          'http://localhost:5000/api/cameras' : 
          'http://localhost:5000/api/cameras/assigned';
        
        const camerasResponse = await axios.get(endpoint, { headers });
        setCameras(camerasResponse.data);

        // Fetch dashboard statistics
        const statsResponse = await axios.get('http://localhost:5000/api/dashboard/stats', { headers });
        setStats({
          totalAnomalies: statsResponse.data.totalAnomalies || 0,
          activeCameras: statsResponse.data.activeCameras || 0,
          recentAnomalies: statsResponse.data.recentAnomalies || []
        });

        setLoading(false);
      } catch (err) {
        console.error('Error fetching data:', err);
        setError(err.message);
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [user]);

  const handleMotionDetected = (cameraId, data) => {
    if (!alertsEnabled) return;
    
    const camera = cameras.find(c => c._id === cameraId);
    const alert = {
      id: Date.now(),
      cameraId,
      cameraName: camera?.name || 'Unknown Camera',
      timestamp: new Date().toISOString(),
      intensity: data.intensity,
      viewed: false
    };
    
    setShowAlerts(prev => [alert, ...prev]);
    
    // Show notification
    if (Notification.permission === 'granted') {
      new Notification(`Motion detected on ${alert.cameraName}`, {
        body: `Intensity: ${(alert.intensity * 100).toFixed(1)}%`
      });
    }
  };

  const handleRecordingStart = (cameraId) => {
    console.log(`Recording started on camera ${cameraId}`);
  };

  const handleRecordingStop = (cameraId, data) => {
    console.log(`Recording stopped on camera ${cameraId}, duration: ${data.duration}s`);
  };

  const toggleFullscreen = (cameraId) => {
    if (fullscreenCamera === cameraId) {
      setFullscreenCamera(null);
    } else {
      setFullscreenCamera(cameraId);
    }
  };

  const filteredCameras = cameras.filter(camera => {
    if (selectedCameraType === 'all') return true;
    return camera.type === selectedCameraType;
  });

  const toggleMessaging = () => {
    setShowMessaging(!showMessaging);
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={2}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Fullscreen camera view */}
      {fullscreenCamera && (
        <Box sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'black',
          zIndex: 2000,
          display: 'flex',
          flexDirection: 'column'
        }}>
          <Box sx={{
            position: 'absolute',
            top: 16,
            right: 16,
            zIndex: 2001,
            display: 'flex',
            gap: 2
          }}>
            <MuiTooltip title="Exit fullscreen">
              <IconButton
                onClick={() => toggleFullscreen(null)}
                sx={{ color: 'white', backgroundColor: 'rgba(0,0,0,0.5)' }}
              >
                <FullscreenExitIcon />
              </IconButton>
            </MuiTooltip>
          </Box>
          
          {cameras.map(camera => (
            camera._id === fullscreenCamera && (
              <Box key={camera._id} sx={{ flex: 1 }}>
                <WebcamProcessor
                  cameraId={camera._id}
                  type={camera.type}
                  ipAddress={camera.ipAddress}
                  streamConfig={camera.streamConfig}
                  onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                  onRecordingStart={handleRecordingStart}
                  onRecordingStop={handleRecordingStop}
                  isFullscreen={true}
                  onFullscreenToggle={() => toggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                />
              </Box>
            )
          ))}
        </Box>
      )}
      
      {/* Main dashboard content */}
      <Box sx={{ 
        position: 'relative',
        opacity: fullscreenCamera ? 0 : 1,
        pointerEvents: fullscreenCamera ? 'none' : 'auto'
      }}>
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          mb: 3
        }}>
          <Typography variant="h4">
            {user?.role === 'admin' ? 'Admin Dashboard' : 'Security Dashboard'}
          </Typography>
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Camera Type</InputLabel>
              <Select
                value={selectedCameraType}
                onChange={(e) => setSelectedCameraType(e.target.value)}
                label="Camera Type"
              >
                <MenuItem value="all">All Cameras</MenuItem>
                <MenuItem value="webcam">Webcams</MenuItem>
                <MenuItem value="ipcam">IP Cameras</MenuItem>
              </Select>
            </FormControl>
            
            <Button
              variant={viewMode === 'grid' ? 'contained' : 'outlined'}
              onClick={() => setViewMode('grid')}
            >
              Grid View
            </Button>
            
            <Button
              variant={viewMode === 'list' ? 'contained' : 'outlined'}
              onClick={() => setViewMode('list')}
            >
              List View
            </Button>
            
            <MuiTooltip title={alertsEnabled ? "Disable alerts" : "Enable alerts"}>
              <IconButton
                onClick={() => setAlertsEnabled(!alertsEnabled)}
                color={alertsEnabled ? "primary" : "default"}
              >
                {alertsEnabled ? <NotificationsIcon /> : <NotificationsOffIcon />}
              </IconButton>
            </MuiTooltip>
            
            <MuiTooltip title="Messaging">
              <IconButton onClick={toggleMessaging} color={showMessaging ? "primary" : "default"}>
                <MessageIcon />
              </IconButton>
            </MuiTooltip>
            
            <MuiTooltip title="Dashboard Settings">
              <IconButton onClick={() => setShowSettings(true)}>
                <SettingsIcon />
              </IconButton>
            </MuiTooltip>
          </Box>
        </Box>

        {/* Statistics Cards */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Total Anomalies
                </Typography>
                <Typography variant="h4">
                  {stats.totalAnomalies}
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Active Cameras
                </Typography>
                <Typography variant="h4">
                  {stats.activeCameras}/{cameras.length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Recent Alerts (24h)
                </Typography>
                <Typography variant="h4">
                  {stats.recentAnomalies.length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Camera Feeds */}
        {viewMode === 'grid' ? (
          <Grid container spacing={3}>
            {filteredCameras.map((camera) => (
              <Grid item xs={12} md={6} lg={4} key={camera._id}>
                <Paper sx={{ p: 2, height: '100%' }}>
                  <Box sx={{ 
                    display: 'flex', 
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 1
                  }}>
                    <Typography variant="h6">
                      {camera.name} - {camera.location}
                    </Typography>
                    <IconButton onClick={() => toggleFullscreen(camera._id)} size="small">
                      <FullscreenIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <Box sx={{ 
                    position: 'relative', 
                    width: '100%', 
                    height: '300px',
                    borderRadius: 1,
                    overflow: 'hidden'
                  }}>
                    <WebcamProcessor
                      cameraId={camera._id}
                      type={camera.type}
                      ipAddress={camera.ipAddress}
                      streamConfig={camera.streamConfig}
                      onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                      onRecordingStart={handleRecordingStart}
                      onRecordingStop={handleRecordingStop}
                      isFullscreen={false}
                      onFullscreenToggle={() => toggleFullscreen(camera._id)}
                      cameraLocation={camera.location}
                    />
                  </Box>
                  <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="textSecondary">
                      Status: <span style={{ 
                        color: camera.status === 'active' ? 'green' : 'red',
                        fontWeight: 'bold'
                      }}>
                        {camera.status}
                      </span>
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Last Active: {new Date(camera.lastActive).toLocaleString()}
                    </Typography>
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filteredCameras.map((camera) => (
              <Paper key={camera._id} sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', gap: 3 }}>
                  <Box sx={{ 
                    position: 'relative', 
                    width: '400px',
                    height: '250px',
                    borderRadius: 1,
                    overflow: 'hidden',
                    flexShrink: 0
                  }}>
                    <WebcamProcessor
                      cameraId={camera._id}
                      type={camera.type}
                      ipAddress={camera.ipAddress}
                      streamConfig={camera.streamConfig}
                      onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                      onRecordingStart={handleRecordingStart}
                      onRecordingStop={handleRecordingStop}
                      isFullscreen={false}
                      onFullscreenToggle={() => toggleFullscreen(camera._id)}
                      cameraLocation={camera.location}
                    />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      mb: 1
                    }}>
                      <Typography variant="h6">
                        {camera.name} - {camera.location}
                      </Typography>
                      <IconButton onClick={() => toggleFullscreen(camera._id)} size="small">
                        <FullscreenIcon fontSize="small" />
                      </IconButton>
                    </Box>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {camera.description || 'No description available'}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 3 }}>
                      <Box>
                        <Typography variant="body2" color="textSecondary">
                          <strong>Type:</strong> {camera.type.toUpperCase()}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          <strong>Status:</strong> <span style={{ 
                            color: camera.status === 'active' ? 'green' : 'red'
                          }}>
                            {camera.status}
                          </span>
                        </Typography>
                      </Box>
                      <Box>
                        <Typography variant="body2" color="textSecondary">
                          <strong>Last Active:</strong> {new Date(camera.lastActive).toLocaleString()}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          <strong>IP Address:</strong> {camera.ipAddress || 'N/A'}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Paper>
            ))}
          </Box>
        )}

        {/* Anomaly Chart */}
        <Grid item xs={12} sx={{ mt: 3 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Anomaly Trends (Last 24 Hours)
            </Typography>
            <Box sx={{ height: 400 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={stats.recentAnomalies}
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="timestamp" />
                  <YAxis />
                  <RechartTooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#8884d8"
                    activeDot={{ r: 8 }}
                    name="Anomalies"
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Box>
      
      {/* Messaging Drawer */}
      <Drawer
        anchor="right"
        open={showMessaging}
        onClose={() => setShowMessaging(false)}
        sx={{ '& .MuiDrawer-paper': { width: { xs: '100%', sm: '80%', md: '50%' } } }}
      >
        <Box sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">Messaging</Typography>
            <IconButton onClick={() => setShowMessaging(false)}>
              <CloseIcon />
            </IconButton>
          </Box>
          <Messaging />
        </Box>
      </Drawer>
      
      {/* Alerts Snackbar */}
      <Snackbar
        open={showAlerts.length > 0}
        autoHideDuration={6000}
        onClose={() => setShowAlerts([])}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ mt: 6 }}
      >
        <Box sx={{ 
          display: 'flex', 
          flexDirection: 'column', 
          gap: 1,
          maxWidth: 400
        }}>
          {showAlerts.slice(0, 3).map(alert => (
            <Alert 
              key={alert.id}
              severity="warning"
              icon={<NotificationsIcon fontSize="inherit" />}
              sx={{ width: '100%' }}
            >
              <Typography variant="subtitle2">
                Motion detected on {alert.cameraName}
              </Typography>
              <Typography variant="body2">
                Intensity: {(alert.intensity * 100).toFixed(1)}% at {new Date(alert.timestamp).toLocaleTimeString()}
              </Typography>
            </Alert>
          ))}
          {showAlerts.length > 3 && (
            <Typography variant="body2" color="text.secondary" align="center">
              +{showAlerts.length - 3} more alerts
            </Typography>
          )}
        </Box>
      </Snackbar>
      
      {/* Settings Dialog */}
      <Dialog open={showSettings} onClose={() => setShowSettings(false)} maxWidth="md" fullWidth>
        <DialogTitle>Dashboard Settings</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box>
              <Typography variant="h6" gutterBottom>Notification Settings</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography>Enable browser notifications</Typography>
                <Button
                  variant="outlined"
                  onClick={() => {
                    if (Notification.permission === 'granted') {
                      alert('Notifications are already enabled');
                    } else {
                      Notification.requestPermission().then(permission => {
                        alert(`Notification permission: ${permission}`);
                      });
                    }
                  }}
                >
                  Request Permission
                </Button>
              </Box>
            </Box>
            
            <Divider />
            
            <Box>
              <Typography variant="h6" gutterBottom>Camera Display Settings</Typography>
              <Box sx={{ display: 'flex', gap: 3 }}>
                <FormControl>
                  <InputLabel>Default View Mode</InputLabel>
                  <Select
                    value={viewMode}
                    onChange={(e) => setViewMode(e.target.value)}
                    label="Default View Mode"
                  >
                    <MenuItem value="grid">Grid View</MenuItem>
                    <MenuItem value="list">List View</MenuItem>
                  </Select>
                </FormControl>
                
                <FormControl>
                  <InputLabel>Default Camera Filter</InputLabel>
                  <Select
                    value={selectedCameraType}
                    onChange={(e) => setSelectedCameraType(e.target.value)}
                    label="Default Camera Filter"
                  >
                    <MenuItem value="all">All Cameras</MenuItem>
                    <MenuItem value="webcam">Webcams</MenuItem>
                    <MenuItem value="ipcam">IP Cameras</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            </Box>
            
            <Divider />
            
            <Box>
              <Typography variant="h6" gutterBottom>System Settings</Typography>
              <Typography variant="body2" color="text.secondary">
                Advanced system settings would be configured here...
              </Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowSettings(false)}>Cancel</Button>
          <Button onClick={() => setShowSettings(false)} variant="contained">Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Dashboard;