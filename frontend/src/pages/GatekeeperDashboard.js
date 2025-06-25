import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Divider,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControlLabel,
  Switch,
  Tabs,
  Tab
} from '@mui/material';
import {
  MeetingRoom as MeetingRoomIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Block as BlockIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  Message as MessageIcon,
  VideoCall as VideoCallIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../contexts/UserContext';
import WebcamProcessor from '../components/WebcamProcessor';
import Messaging from '../components/Messaging';

const GatekeeperDashboard = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [gateCameras, setGateCameras] = useState([]);
  const [entranceAlerts, setEntranceAlerts] = useState([]);
  const [accessRequestDialogOpen, setAccessRequestDialogOpen] = useState(false);
  const [accessRequest, setAccessRequest] = useState({
    name: '',
    id: '',
    reason: '',
    isPreApproved: false
  });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTab, setSelectedTab] = useState(0);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch gate cameras
        const camerasResponse = await axios.get(
          'http://localhost:5000/api/gatekeeper/cameras',
          { headers: { 'x-auth-token': token } }
        );
        
        // Fetch entrance alerts
        const alertsResponse = await axios.get(
          'http://localhost:5000/api/gatekeeper/alerts',
          { headers: { 'x-auth-token': token } }
        );
        
        setGateCameras(camerasResponse.data);
        setEntranceAlerts(alertsResponse.data);
      } catch (err) {
        console.error('Error fetching gatekeeper data:', err);
        setError('Failed to load data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();

    // Set up timer to update current time every minute
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    
    // Refresh data every 2 minutes
    const dataInterval = setInterval(fetchData, 120000);

    return () => {
      clearInterval(timer);
      clearInterval(dataInterval);
    };
  }, []);
  
  const handleNewAccessRequest = () => {
    setAccessRequest({
      name: '',
      id: '',
      reason: '',
      isPreApproved: false
    });
    setAccessRequestDialogOpen(true);
  };
  
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setAccessRequest(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  const handleSwitchChange = (e) => {
    setAccessRequest(prev => ({
      ...prev,
      isPreApproved: e.target.checked
    }));
  };
  
  const handleSubmitRequest = async () => {
    try {
      const token = localStorage.getItem('token');
      
      await axios.post(
        'http://localhost:5000/api/gatekeeper/access-request',
        accessRequest,
        { headers: { 'x-auth-token': token } }
      );
      
      setAccessRequestDialogOpen(false);
      
      // Show success message (in a real app you might use a snackbar)
      alert('Access request submitted successfully');
    } catch (err) {
      console.error('Error submitting access request:', err);
      setError('Failed to submit access request. Please try again.');
    }
  };
  
  const handleAcknowledgeAlert = async (alertId) => {
    try {
      const token = localStorage.getItem('token');
      
      await axios.post(
        `http://localhost:5000/api/gatekeeper/alerts/${alertId}/acknowledge`,
        {},
        { headers: { 'x-auth-token': token } }
      );
      
      // Update the alerts list
      setEntranceAlerts(
        entranceAlerts.map(alert => 
          alert._id === alertId
            ? { ...alert, status: 'acknowledged' }
            : alert
        )
      );
    } catch (err) {
      console.error('Error acknowledging alert:', err);
      setError('Failed to acknowledge alert. Please try again.');
    }
  };
  
  const getAlertStatusColor = (status) => {
    switch (status) {
      case 'new':
        return 'error';
      case 'acknowledged':
        return 'warning';
      case 'resolved':
        return 'success';
      default:
        return 'default';
    }
  };
  
  const handleTabChange = (event, newValue) => {
    setSelectedTab(newValue);
  };

  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    // You could add specific handling for entrance motion detection here
  };

  const toggleFullscreen = (cameraId) => {
    setFullscreenCamera(fullscreenCamera === cameraId ? null : cameraId);
  };
  
  const handleRecordingStart = (cameraId) => {
    console.log('Recording started on:', cameraId);
    setRecordingStatus(prev => ({
      ...prev,
      [cameraId]: { recording: true, startTime: new Date() }
    }));
  };
  
  const handleRecordingStop = (cameraId, data) => {
    console.log('Recording stopped:', data);
    setRecordingStatus(prev => ({
      ...prev,
      [cameraId]: { recording: false, duration: data.duration }
    }));
  };
  
  if (loading) {
    return (
      <Container sx={{ py: 4, textAlign: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }
  
  if (error) {
    return (
      <Container sx={{ py: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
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
              <FullscreenExitIcon />
            </IconButton>
          </Box>
          
          {gateCameras.map(camera => (
            camera._id === fullscreenCamera && (
              <Box key={camera._id} sx={{ flex: 1 }}>
                <WebcamProcessor
                  cameraId={camera._id}
                  type={camera.type}
                  ipAddress={camera.ipAddress}
                  streamConfig={camera.streamConfig}
                  onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                  onRecordingStart={() => handleRecordingStart(camera._id)}
                  onRecordingStop={(data) => handleRecordingStop(camera._id, data)}
                  isFullscreen={true}
                  onFullscreenToggle={() => toggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={true} // Gatekeepers can record
                  allowPTZ={camera.type === 'ptz'} // Gatekeepers can control PTZ if camera supports it
                />
              </Box>
            )
          ))}
        </Box>
      )}
      
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <MeetingRoomIcon sx={{ mr: 1 }} />
        Gatekeeper Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome, {user?.firstName || user?.username || 'Gatekeeper'} | Current time: {currentTime.toLocaleTimeString()} | Entry points: {gateCameras.length}
      </Typography>
      
      <Box sx={{ mb: 4 }}>
        <Paper>
          <Tabs value={selectedTab} onChange={handleTabChange} variant="fullWidth">
            <Tab label="Entry Points" />
            <Tab label="Entrance Alerts" />
            <Tab label="Messages" />
          </Tabs>
        </Paper>
      </Box>

      {/* Entry Points Tab */}
      {selectedTab === 0 && (
        <>
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
            <Button 
              variant="contained" 
              color="primary"
              onClick={handleNewAccessRequest}
            >
              New Access Request
            </Button>
          </Box>

          <Grid container spacing={3}>
            {gateCameras.length === 0 ? (
              <Grid item xs={12}>
                <Alert severity="info">No gate cameras are currently assigned to you.</Alert>
              </Grid>
            ) : (
              gateCameras.map(camera => (
                <Grid item xs={12} md={6} key={camera._id}>
                  <Paper sx={{ p: 2 }}>
                    <Box sx={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      mb: 1
                    }}>
                      <Typography variant="h6">
                        {camera.name} - {camera.location}
                        <Chip 
                          label={camera.status} 
                          color={camera.status === 'active' ? 'success' : 'error'}
                          size="small"
                          sx={{ ml: 2 }}
                        />
                        {camera.type === 'ptz' && (
                          <Chip 
                            size="small" 
                            label="PTZ" 
                            color="primary" 
                            sx={{ ml: 1 }} 
                          />
                        )}
                      </Typography>
                      <Box>
                        {recordingStatus[camera._id]?.recording && (
                          <Chip 
                            size="small" 
                            color="error" 
                            label="REC" 
                            icon={<VideoCallIcon />} 
                            sx={{ mr: 1 }} 
                          />
                        )}
                        <IconButton onClick={() => toggleFullscreen(camera._id)} size="small">
                          <FullscreenIcon fontSize="small" />
                        </IconButton>
                      </Box>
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
                        onRecordingStart={() => handleRecordingStart(camera._id)}
                        onRecordingStop={(data) => handleRecordingStop(camera._id, data)}
                        isFullscreen={false}
                        onFullscreenToggle={() => toggleFullscreen(camera._id)}
                        cameraLocation={camera.location}
                        allowRecording={true} // Gatekeepers can record
                        allowPTZ={camera.type === 'ptz'} // Gatekeepers can control PTZ if camera supports it
                      />
                    </Box>
                    
                    <Box sx={{ mt: 1, display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="textSecondary">
                        Position: {camera.location}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Last Activity: {new Date(camera.lastActive || Date.now()).toLocaleTimeString()}
                      </Typography>
                    </Box>
                  </Paper>
                </Grid>
              ))
            )}
          </Grid>
        </>
      )}
      
      {/* Entrance Alerts Tab */}
      {selectedTab === 1 && (
        <Box>
          <Typography variant="h6" gutterBottom display="flex" alignItems="center">
            <WarningIcon sx={{ mr: 1 }} />
            Recent Entry Alerts
          </Typography>
          
          {entranceAlerts.length === 0 ? (
            <Alert severity="success">No pending alerts. All entrances are secure.</Alert>
          ) : (
            <List sx={{ bgcolor: 'background.paper' }}>
              {entranceAlerts.map((alert, index) => (
                <React.Fragment key={alert._id}>
                  {index > 0 && <Divider />}
                  <ListItem>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Typography variant="h6">
                            {alert.type} at {alert.location}
                          </Typography>
                          <Chip 
                            label={alert.status}
                            color={getAlertStatusColor(alert.status)}
                            size="small"
                            sx={{ ml: 2 }}
                          />
                        </Box>
                      }
                      secondary={
                        <>
                          <Typography component="span" variant="body2">
                            Time: {new Date(alert.timestamp).toLocaleString()}
                          </Typography>
                          <br />
                          <Typography component="span" variant="body2">
                            {alert.details}
                          </Typography>
                        </>
                      }
                    />
                    <ListItemSecondaryAction>
                      {alert.status === 'new' && (
                        <Button
                          variant="contained"
                          color="primary"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => handleAcknowledgeAlert(alert._id)}
                        >
                          Acknowledge
                        </Button>
                      )}
                      {alert.status === 'acknowledged' && (
                        <Button
                          variant="contained"
                          color="secondary"
                          startIcon={<BlockIcon />}
                          onClick={() => {/* Handle deny access */}}
                        >
                          Deny Access
                        </Button>
                      )}
                    </ListItemSecondaryAction>
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          )}
        </Box>
      )}

      {/* Messages Tab */}
      {selectedTab === 2 && (
        <Messaging />
      )}
      
      {/* Access Request Dialog */}
      <Dialog open={accessRequestDialogOpen} onClose={() => setAccessRequestDialogOpen(false)}>
        <DialogTitle>New Access Request</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            id="name"
            name="name"
            label="Visitor Name"
            type="text"
            fullWidth
            value={accessRequest.name}
            onChange={handleInputChange}
          />
          
          <TextField
            margin="dense"
            id="id"
            name="id"
            label="ID Number"
            type="text"
            fullWidth
            value={accessRequest.id}
            onChange={handleInputChange}
          />
          
          <TextField
            margin="dense"
            id="reason"
            name="reason"
            label="Reason for Visit"
            type="text"
            multiline
            rows={4}
            fullWidth
            value={accessRequest.reason}
            onChange={handleInputChange}
          />
          
          <FormControlLabel
            control={
              <Switch
                checked={accessRequest.isPreApproved}
                onChange={handleSwitchChange}
                name="isPreApproved"
                color="primary"
              />
            }
            label="Pre-approved visitor"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccessRequestDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmitRequest} color="primary" variant="contained">
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default GatekeeperDashboard; 