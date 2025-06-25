import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Alert,
  CircularProgress,
  IconButton
} from '@mui/material';
import {
  Assignment as AssignmentIcon,
  ViewList as ViewListIcon,
  Security as SecurityIcon,
  Videocam as VideocamIcon,
  Message as MessageIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  VideoCall as VideoCallIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../contexts/UserContext';
import WebcamProcessor from '../components/WebcamProcessor';
import Messaging from '../components/Messaging';

// TabPanel component
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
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

const SecurityOfficerDashboard = () => {
  const { user } = useUser();
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assignedAreas, setAssignedAreas] = useState([]);
  const [assignedCameras, setAssignedCameras] = useState([]);
  const [activeAnomalies, setActiveAnomalies] = useState([]);
  const [acknowledgeDialogOpen, setAcknowledgeDialogOpen] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [acknowledgmentNotes, setAcknowledgmentNotes] = useState('');
  const [escalationLevel, setEscalationLevel] = useState('');
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch assigned areas
        const areasResponse = await axios.get(
          'http://localhost:5000/api/security/assigned-areas',
          { headers: { 'x-auth-token': token } }
        );
        
        // Fetch assigned cameras
        const camerasResponse = await axios.get(
          'http://localhost:5000/api/security/assigned-cameras',
          { headers: { 'x-auth-token': token } }
        );
        
        // Fetch active anomalies
        const anomaliesResponse = await axios.get(
          'http://localhost:5000/api/security/active-anomalies',
          { headers: { 'x-auth-token': token } }
        );
        
        setAssignedAreas(areasResponse.data);
        setAssignedCameras(camerasResponse.data);
        setActiveAnomalies(anomaliesResponse.data);
      } catch (err) {
        console.error('Error fetching security officer data:', err);
        setError('Failed to load data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
    // Refresh data every minute
    const interval = setInterval(fetchData, 60000);
    
    return () => clearInterval(interval);
  }, []);
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleAcknowledgeAnomaly = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setAcknowledgmentNotes('');
    setEscalationLevel(anomaly.severityLevel || 'medium');
    setAcknowledgeDialogOpen(true);
  };
  
  const handleAcknowledgeSubmit = async () => {
    try {
      const token = localStorage.getItem('token');
      
      await axios.post(
        `http://localhost:5000/api/anomalies/${selectedAnomaly._id}/acknowledge`,
        {
          notes: acknowledgmentNotes,
          escalationLevel
        },
        { headers: { 'x-auth-token': token } }
      );
      
      // Update the anomalies list
      setActiveAnomalies(
        activeAnomalies.map(anomaly => 
          anomaly._id === selectedAnomaly._id
            ? { ...anomaly, status: 'acknowledged', acknowledgment: { notes: acknowledgmentNotes } }
            : anomaly
        )
      );
      
      setAcknowledgeDialogOpen(false);
    } catch (err) {
      console.error('Error acknowledging anomaly:', err);
      setError('Failed to acknowledge anomaly. Please try again.');
    }
  };
  
  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high':
        return 'error';
      case 'medium':
        return 'warning';
      case 'low':
        return 'success';
      default:
        return 'default';
    }
  };

  const toggleFullscreen = (cameraId) => {
    setFullscreenCamera(fullscreenCamera === cameraId ? null : cameraId);
  };

  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    // Security officer specific handling could be added here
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
                  onFullscreenToggle={() => toggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={true} // Security officers can record
                  allowPTZ={camera.type === 'ptz'} // Security officers can control PTZ if camera supports it
                />
              </Box>
            )
          ))}
        </Box>
      )}
      
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <SecurityIcon sx={{ mr: 1 }} />
        Security Officer Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome, {user?.firstName || user?.username || 'Officer'}! | Assigned areas: {assignedAreas.length} | Cameras: {assignedCameras.length}
      </Typography>
      
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Active Anomalies" icon={<AssignmentIcon />} iconPosition="start" />
          <Tab label="Assigned Areas" icon={<ViewListIcon />} iconPosition="start" />
          <Tab label="Live Cameras" icon={<VideocamIcon />} iconPosition="start" />
          <Tab label="Messages" icon={<MessageIcon />} iconPosition="start" />
        </Tabs>
      </Box>
      
      <TabPanel value={tabValue} index={0}>
        <Typography variant="h6" gutterBottom>
          Active Anomalies Requiring Attention
        </Typography>
        
        {activeAnomalies.length === 0 ? (
          <Alert severity="info">No active anomalies at this time. All clear!</Alert>
        ) : (
          <Grid container spacing={3}>
            {activeAnomalies.map(anomaly => (
              <Grid item xs={12} key={anomaly._id}>
                <Paper sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6">
                      {anomaly.type} 
                      <Chip 
                        label={anomaly.severityLevel} 
                        color={getSeverityColor(anomaly.severityLevel)}
                        size="small"
                        sx={{ ml: 2 }}
                      />
                    </Typography>
                    <Chip 
                      label={anomaly.status}
                      color={anomaly.status === 'new' ? 'error' : 'default'}
                    />
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="textSecondary">
                      Camera: {anomaly.cameraName || 'Unknown'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Location: {anomaly.location || 'Unknown'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Detected: {new Date(anomaly.timestamp).toLocaleString()}
                    </Typography>
                  </Box>
                  
                  {anomaly.status === 'new' ? (
                    <Button 
                      variant="contained" 
                      color="primary"
                      onClick={() => handleAcknowledgeAnomaly(anomaly)}
                    >
                      Acknowledge
                    </Button>
                  ) : (
                    <Typography variant="body2">
                      Acknowledged: {anomaly.acknowledgment?.acknowledgedAt 
                        ? new Date(anomaly.acknowledgment.acknowledgedAt).toLocaleString()
                        : 'Pending'}
                    </Typography>
                  )}
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>
      
      <TabPanel value={tabValue} index={1}>
        <Typography variant="h6" gutterBottom>
          Assigned Security Areas
        </Typography>
        
        {assignedAreas.length === 0 ? (
          <Alert severity="info">No areas currently assigned to you.</Alert>
        ) : (
          <Grid container spacing={3}>
            {assignedAreas.map(area => (
              <Grid item xs={12} md={6} key={area._id}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">{area.name}</Typography>
                  <Typography variant="body2" color="textSecondary" paragraph>
                    {area.description}
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {area.tags && area.tags.map(tag => (
                      <Chip 
                        key={tag}
                        label={tag}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                    ))}
                  </Box>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2">
                    Cameras in this area: {area.cameras?.length || 0}
                  </Typography>
                  <Typography variant="subtitle2">
                    Risk level: 
                    <Chip 
                      label={area.riskLevel} 
                      color={getSeverityColor(area.riskLevel)}
                      size="small"
                      sx={{ ml: 1 }}
                    />
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <Typography variant="h6" gutterBottom>
          Live Camera Feeds
        </Typography>
        
        {assignedCameras.length === 0 ? (
          <Alert severity="info">No cameras assigned to you.</Alert>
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
                      allowRecording={true} // Security officers can record
                      allowPTZ={camera.type === 'ptz'} // Security officers can control PTZ if camera supports it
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
      </TabPanel>

      <TabPanel value={tabValue} index={3}>
        <Messaging />
      </TabPanel>
      
      {/* Acknowledge Anomaly Dialog */}
      <Dialog open={acknowledgeDialogOpen} onClose={() => setAcknowledgeDialogOpen(false)}>
        <DialogTitle>Acknowledge Anomaly</DialogTitle>
        <DialogContent>
          <Typography variant="body1" paragraph>
            You are acknowledging a {selectedAnomaly?.severityLevel || 'medium'} severity {selectedAnomaly?.type || 'unknown'} anomaly
            detected at {selectedAnomaly?.location || 'Unknown location'}.
          </Typography>
          
          <FormControl fullWidth margin="normal">
            <InputLabel id="escalation-level-label">Escalation Level</InputLabel>
            <Select
              labelId="escalation-level-label"
              value={escalationLevel}
              onChange={(e) => setEscalationLevel(e.target.value)}
              label="Escalation Level"
            >
              <MenuItem value="low">Low - Routine Follow-up</MenuItem>
              <MenuItem value="medium">Medium - Supervisor Attention</MenuItem>
              <MenuItem value="high">High - Immediate Response</MenuItem>
            </Select>
          </FormControl>
          
          <TextField
            margin="normal"
            label="Notes"
            multiline
            rows={4}
            fullWidth
            value={acknowledgmentNotes}
            onChange={(e) => setAcknowledgmentNotes(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialogOpen(false)}>Cancel</Button>
          <Button 
            variant="contained" 
            color="primary"
            onClick={handleAcknowledgeSubmit}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SecurityOfficerDashboard; 