import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Alert,
  CircularProgress,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  TextField,
  Tabs,
  Tab,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction
} from '@mui/material';
import {
  CameraAlt as CameraIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  Videocam as VideocamIcon,
  VideoCall as VideoCallIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../contexts/UserContext';
import Messaging from '../components/Messaging';
import WebcamProcessor from '../components/WebcamProcessor';

const OperatorDashboard = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assignedCameras, setAssignedCameras] = useState([]);
  const [activeAnomalies, setActiveAnomalies] = useState([]);
  const [tabValue, setTabValue] = useState(0);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [acknowledgmentNotes, setAcknowledgmentNotes] = useState('');
  const [acknowledgeDialogOpen, setAcknowledgeDialogOpen] = useState(false);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch assigned cameras
        try {
          const camerasResponse = await axios.get(
            'http://localhost:5000/api/cameras/assigned',
            { headers: { 'x-auth-token': token } }
          );
          setAssignedCameras(camerasResponse.data);
        } catch (cameraErr) {
          console.error('Error fetching camera data:', cameraErr);
          setAssignedCameras([]);
        }
        
        // Fetch active anomalies
        try {
          const anomaliesResponse = await axios.get(
            'http://localhost:5000/api/anomalies/active',
            { headers: { 'x-auth-token': token } }
          );
          setActiveAnomalies(anomaliesResponse.data);
        } catch (anomalyErr) {
          console.error('Error fetching anomaly data:', anomalyErr);
          setActiveAnomalies([]);
        }
      } catch (err) {
        console.error('Error fetching operator data:', err);
        setError('Failed to load dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
    // Refresh data every 30 seconds
    const interval = setInterval(fetchData, 30000);
    
    return () => clearInterval(interval);
  }, []);
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleOpenAcknowledgeDialog = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setAcknowledgeDialogOpen(true);
  };
  
  const handleAcknowledgeAnomaly = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `http://localhost:5000/api/anomalies/${selectedAnomaly._id}/acknowledge`,
        { notes: acknowledgmentNotes },
        { headers: { 'x-auth-token': token } }
      );
      
      // Update local state
      setActiveAnomalies(prev => prev.filter(a => a._id !== selectedAnomaly._id));
      setAcknowledgeDialogOpen(false);
      setAcknowledgmentNotes('');
    } catch (err) {
      console.error('Error acknowledging anomaly:', err);
      setError('Failed to acknowledge anomaly. Please try again.');
    }
  };

  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    // Operators can handle anomalies but don't need immediate action for simple motion
  };

  const handleToggleFullscreen = (cameraId) => {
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

  if (loading && assignedCameras.length === 0) {
    return (
      <Container sx={{ mt: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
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
              onClick={() => handleToggleFullscreen(null)}
              sx={{ color: 'white', backgroundColor: 'rgba(0,0,0,0.5)' }}
            >
              <FullscreenExitIcon />
            </IconButton>
          </Box>
          
          {assignedCameras.map(camera => (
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
                  onFullscreenToggle={() => handleToggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={true} // Operators can record
                  allowPTZ={camera.type === 'ptz'} // Operators can control PTZ if camera supports it
                />
              </Box>
            )
          ))}
        </Box>
      )}
      
      <Box sx={{ 
        position: 'relative',
        opacity: fullscreenCamera ? 0 : 1,
        pointerEvents: fullscreenCamera ? 'none' : 'auto'
      }}>
        <Typography variant="h4" gutterBottom display="flex" alignItems="center">
          <CameraIcon sx={{ mr: 1 }} />
          Operator Dashboard
        </Typography>
        
        <Typography variant="subtitle1" color="textSecondary" gutterBottom>
          Welcome, {user?.firstName || user?.username || 'Operator'} | You have access to {assignedCameras.length} camera{assignedCameras.length !== 1 ? 's' : ''}
        </Typography>
        
        <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between' }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab label="Camera Feeds" icon={<VideocamIcon />} iconPosition="start" />
            <Tab label="Active Anomalies" icon={<WarningIcon />} iconPosition="start" />
            <Tab label="Messages" icon={<VideoCallIcon />} iconPosition="start" />
          </Tabs>
          
          {activeAnomalies.length > 0 && tabValue !== 1 && (
            <Chip 
              color="error" 
              icon={<WarningIcon />} 
              label={`${activeAnomalies.length} Anomalies`} 
              onClick={() => setTabValue(1)} 
            />
          )}
        </Box>
        
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}
        
        {/* Camera Feeds Tab */}
        {tabValue === 0 && (
          <>
            {assignedCameras.length === 0 ? (
              <Alert severity="info">No cameras have been assigned to you yet.</Alert>
            ) : (
              <Grid container spacing={3}>
                {assignedCameras.map(camera => (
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
                          <IconButton onClick={() => handleToggleFullscreen(camera._id)} size="small">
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
                          onFullscreenToggle={() => handleToggleFullscreen(camera._id)}
                          cameraLocation={camera.location}
                          allowRecording={true} // Operators can record
                          allowPTZ={camera.type === 'ptz'} // Operators can control PTZ if camera supports it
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
            )}
          </>
        )}
        
        {/* Active Anomalies Tab */}
        {tabValue === 1 && (
          <>
            <Typography variant="h6" gutterBottom>
              Active Anomalies
            </Typography>
            
            {activeAnomalies.length === 0 ? (
              <Alert severity="success">No active anomalies requiring your attention.</Alert>
            ) : (
              <List>
                {activeAnomalies.map(anomaly => (
                  <Paper key={anomaly._id} sx={{ mb: 2 }}>
                    <ListItem>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <WarningIcon color="error" sx={{ mr: 1 }} />
                            <Typography variant="h6">
                              {anomaly.type} Detected - {anomaly.severity} Severity
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <>
                            <Typography component="span" variant="body1">
                              Location: {anomaly.location?.description || anomaly.cameraId?.location || 'Unknown'}
                            </Typography>
                            <br />
                            <Typography component="span" variant="body2" color="textSecondary">
                              Time: {new Date(anomaly.timestamp).toLocaleString()}
                              <br />
                              Camera: {anomaly.cameraId?.name || 'Unknown Camera'}
                              <br />
                              Confidence: {(anomaly.confidence * 100).toFixed(1)}%
                            </Typography>
                          </>
                        }
                      />
                      <ListItemSecondaryAction>
                        <Button
                          variant="contained"
                          color="primary"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => handleOpenAcknowledgeDialog(anomaly)}
                        >
                          Acknowledge
                        </Button>
                      </ListItemSecondaryAction>
                    </ListItem>
                  </Paper>
                ))}
              </List>
            )}
          </>
        )}
        
        {/* Messages Tab */}
        {tabValue === 2 && (
          <Messaging />
        )}
      </Box>
      
      {/* Acknowledge Anomaly Dialog */}
      <Dialog open={acknowledgeDialogOpen} onClose={() => setAcknowledgeDialogOpen(false)}>
        <DialogTitle>Acknowledge Anomaly</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you acknowledging the {selectedAnomaly?.type} anomaly at {selectedAnomaly?.cameraId?.location || 'Unknown Location'}?
            Please provide any additional notes:
          </DialogContentText>
          <TextField
            autoFocus
            margin="dense"
            label="Notes"
            fullWidth
            multiline
            rows={4}
            value={acknowledgmentNotes}
            onChange={(e) => setAcknowledgmentNotes(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleAcknowledgeAnomaly} color="primary" variant="contained">
            Confirm Acknowledgment
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default OperatorDashboard; 