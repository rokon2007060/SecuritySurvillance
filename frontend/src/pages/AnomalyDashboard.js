import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Grid, Card, CardContent, CardMedia,
  Button, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl,
  InputLabel, Tabs, Tab, IconButton, Alert
} from '@mui/material';
import { 
  WarningAmber as AlertIcon,
  Visibility as ViewIcon,
  Done as ResolvedIcon,
  Close as FalseAlarmIcon,
  MoreVert as MoreIcon,
  Fullscreen as FullscreenIcon,
  Message as MessageIcon,
  Videocam as VideocamIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../components/WebcamProcessor';
import Messaging from '../components/Messaging';

const statusColors = {
  new: 'error',
  reviewing: 'warning',
  resolved: 'success',
  false_alarm: 'default'
};

const AnomalyDashboard = () => {
  const [anomalies, setAnomalies] = useState([]);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [cameras, setCameras] = useState([]);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  
  useEffect(() => {
    fetchAnomalies();
    fetchCameras();
    // Fetch anomalies every 30 seconds
    const interval = setInterval(fetchAnomalies, 30000);
    return () => clearInterval(interval);
  }, []);
  
  const fetchAnomalies = async () => {
    try {
      const response = await axios.get('/api/anomalies');
      setAnomalies(response.data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (error) {
      console.error('Error fetching anomalies:', error);
    }
  };

  const fetchCameras = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/camera-management/assigned', {
        headers: {
          'x-auth-token': token
        }
      });
      
      // Handle different response structures
      let camerasData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        camerasData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        camerasData = response.data;
      } else if (response.data && Array.isArray(response.data.cameras)) {
        // Nested cameras array
        camerasData = response.data.cameras;
      } else {
        // Fallback to empty array
        camerasData = [];
        console.warn('Unexpected camera API response structure:', response.data);
      }
      
      // Ensure cameras is always an array
      setCameras(Array.isArray(camerasData) ? camerasData : []);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      // Set empty array on error to prevent crashes
      setCameras([]);
    }
  };
  
  const handleViewAnomaly = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setStatus(anomaly.status);
    setNotes(anomaly.notes || '');
    setDialogOpen(true);
  };
  
  const handleUpdateAnomaly = async () => {
    try {
      await axios.put(`/api/anomalies/${selectedAnomaly._id}`, {
        status,
        notes
      });
      setDialogOpen(false);
      fetchAnomalies();
    } catch (error) {
      console.error('Error updating anomaly:', error);
    }
  };
  
  const getTodayAnomalies = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return anomalies.filter(a => new Date(a.createdAt) >= today);
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const toggleFullscreen = (cameraId) => {
    setFullscreenCamera(fullscreenCamera === cameraId ? null : cameraId);
  };

  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
  };
  
  return (
    <Box sx={{ p: 3, background: '#FFFFFF' }}>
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
            <IconButton
              onClick={() => toggleFullscreen(null)}
              sx={{ color: 'white', backgroundColor: 'rgba(0,0,0,0.5)' }}
            >
              <FullscreenIcon />
            </IconButton>
          </Box>
          
          {Array.isArray(cameras) && cameras.map(camera => (
            camera._id === fullscreenCamera && (
              <Box key={camera._id} sx={{ flex: 1 }}>
                <WebcamProcessor
                  cameraId={camera._id}
                  type={camera.type}
                  ipAddress={camera.ipAddress}
                  streamConfig={camera.streamConfig}
                  onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                  onRecordingStart={() => console.log('Recording started on:', camera._id)}
                  onRecordingStop={(data) => console.log('Recording stopped:', data)}
                  isFullscreen={true}
                  onFullscreenToggle={() => toggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={true} 
                  allowPTZ={true}
                />
              </Box>
            )
          ))}
        </Box>
      )}

      <Typography variant="h4" gutterBottom sx={{ color: '#1E293B' }}>
        Anomaly Detection Dashboard
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Anomaly Overview" icon={<AlertIcon />} iconPosition="start" />
          <Tab label="Live Cameras" icon={<VideocamIcon />} iconPosition="start" />
          <Tab label="Messaging" icon={<MessageIcon />} iconPosition="start" />
        </Tabs>
      </Box>
      
      {/* Anomaly Overview Tab */}
      {tabValue === 0 && (
        <>
          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ 
                background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6">Today's Alerts</Typography>
                  <Typography variant="h3">{getTodayAnomalies().length}</Typography>
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ 
                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6">Pending Review</Typography>
                  <Typography variant="h3">
                    {anomalies.filter(a => a.status === 'new').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ 
                background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6">Resolved</Typography>
                  <Typography variant="h3">
                    {anomalies.filter(a => a.status === 'resolved').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            
            <Grid item xs={12} sm={6} md={3}>
              <Card sx={{ 
                background: 'linear-gradient(135deg, #64748B 0%, #475569 100%)',
                color: 'white'
              }}>
                <CardContent>
                  <Typography variant="h6">False Alarms</Typography>
                  <Typography variant="h3">
                    {anomalies.filter(a => a.status === 'false_alarm').length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
          
          {/* Anomalies Table */}
          <Paper sx={{ p: 2 }}>
            <Typography variant="h5" gutterBottom>Recent Anomalies</Typography>
            
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Type</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>Time</TableCell>
                    <TableCell>Confidence</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {anomalies.map((anomaly) => (
                    <TableRow key={anomaly._id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <AlertIcon color="error" sx={{ mr: 1 }} />
                          {anomaly.type}
                        </Box>
                      </TableCell>
                      <TableCell>{anomaly.location}</TableCell>
                      <TableCell>{new Date(anomaly.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{(anomaly.confidence * 100).toFixed(1)}%</TableCell>
                      <TableCell>
                        <Chip 
                          label={anomaly.status} 
                          color={statusColors[anomaly.status]}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Button 
                          startIcon={<ViewIcon />}
                          onClick={() => handleViewAnomaly(anomaly)}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}

      {/* Live Cameras Tab */}
      {tabValue === 1 && (
        <>
          <Typography variant="h5" gutterBottom>Live Camera Feeds</Typography>
          {!Array.isArray(cameras) || cameras.length === 0 ? (
            <Alert severity="info">No cameras have been assigned to you.</Alert>
          ) : (
            <Grid container spacing={3}>
              {Array.isArray(cameras) && cameras.map(camera => (
                <Grid item xs={12} md={6} lg={4} key={camera._id}>
                  <Paper sx={{ p: 2 }}>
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
                        onRecordingStart={() => console.log('Recording started on:', camera._id)}
                        onRecordingStop={(data) => console.log('Recording stopped:', data)}
                        isFullscreen={false}
                        onFullscreenToggle={() => toggleFullscreen(camera._id)}
                        cameraLocation={camera.location}
                        allowRecording={true}
                        allowPTZ={true}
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
                        Last Active: {new Date(camera.lastActive || Date.now()).toLocaleString()}
                      </Typography>
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          )}
        </>
      )}

      {/* Messaging Tab */}
      {tabValue === 2 && (
        <Messaging />
      )}
      
      {/* Anomaly Detail Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        {selectedAnomaly && (
          <>
            <DialogTitle>
              {selectedAnomaly.type} Detected at {selectedAnomaly.location}
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <img 
                    src={selectedAnomaly.frameData} 
                    alt="Anomaly" 
                    style={{ width: '100%', borderRadius: 8 }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="body1">
                    <strong>Time:</strong> {new Date(selectedAnomaly.createdAt).toLocaleString()}
                  </Typography>
                  <Typography variant="body1">
                    <strong>Confidence:</strong> {(selectedAnomaly.confidence * 100).toFixed(1)}%
                  </Typography>
                  <Typography variant="body1">
                    <strong>Camera:</strong> {selectedAnomaly.cameraId}
                  </Typography>
                  
                  <Box sx={{ mt: 3 }}>
                    <FormControl fullWidth sx={{ mb: 2 }}>
                      <InputLabel>Status</InputLabel>
                      <Select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        label="Status"
                      >
                        <MenuItem value="new">New</MenuItem>
                        <MenuItem value="reviewing">Reviewing</MenuItem>
                        <MenuItem value="resolved">Resolved</MenuItem>
                        <MenuItem value="false_alarm">False Alarm</MenuItem>
                      </Select>
                    </FormControl>
                    
                    <TextField
                      label="Notes"
                      multiline
                      rows={4}
                      fullWidth
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </Box>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button 
                variant="contained" 
                color="primary"
                onClick={handleUpdateAnomaly}
              >
                Update
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default AnomalyDashboard;
