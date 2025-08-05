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
import RoleCameraViewer from '../components/RoleCameraViewer';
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
  const [activeAnomalies, setActiveAnomalies] = useState([]);
  const [acknowledgeDialogOpen, setAcknowledgeDialogOpen] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [acknowledgmentNotes, setAcknowledgmentNotes] = useState('');
  const [escalationLevel, setEscalationLevel] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch assigned areas
        try {
          const areasResponse = await axios.get(
            'http://localhost:5000/api/security/assigned-areas',
            { headers: { 'x-auth-token': token } }
          );
          setAssignedAreas(areasResponse.data);
        } catch (err) {
          console.warn('Could not fetch assigned areas:', err);
          setAssignedAreas([]);
        }
        
        // Fetch active anomalies
        try {
          const anomaliesResponse = await axios.get(
            'http://localhost:5000/api/security/active-anomalies',
            { headers: { 'x-auth-token': token } }
          );
          setActiveAnomalies(anomaliesResponse.data);
        } catch (err) {
          console.warn('Could not fetch active anomalies:', err);
          setActiveAnomalies([]);
        }
      } catch (err) {
        console.error('Error fetching security officer data:', err);
        setError('Failed to load some data. Camera access should still be available.');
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

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <SecurityIcon sx={{ mr: 1 }} />
        Security Officer Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome, {user?.firstName || user?.username || 'Security Officer'}
      </Typography>
      
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between' }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Camera System" icon={<VideocamIcon />} iconPosition="start" />
          <Tab 
            label={`Active Anomalies (${activeAnomalies.length})`} 
            icon={<AssignmentIcon />} 
            iconPosition="start" 
          />
          <Tab 
            label={`Assigned Areas (${assignedAreas.length})`} 
            icon={<ViewListIcon />} 
            iconPosition="start" 
          />
          <Tab label="Messages" icon={<MessageIcon />} iconPosition="start" />
        </Tabs>
        
        {activeAnomalies.length > 0 && tabValue !== 1 && (
          <Chip 
            color="error" 
            icon={<AssignmentIcon />} 
            label={`${activeAnomalies.length} Anomalies Pending`} 
            onClick={() => setTabValue(1)} 
          />
        )}
      </Box>
      
      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Camera System Tab */}
      <TabPanel value={tabValue} index={0}>
        <RoleCameraViewer />
      </TabPanel>

      {/* Active Anomalies Tab */}
      <TabPanel value={tabValue} index={1}>
        <Typography variant="h6" gutterBottom>
          Active Anomalies Requiring Attention
        </Typography>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : activeAnomalies.length === 0 ? (
          <Alert severity="success">
            No active anomalies at this time. All incidents have been resolved.
          </Alert>
        ) : (
          <Grid container spacing={2}>
            {activeAnomalies.map((anomaly) => (
              <Grid item xs={12} md={6} key={anomaly._id}>
                <Paper sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Typography variant="h6">
                      {anomaly.type || 'Security Incident'}
                    </Typography>
                    <Chip
                      label={anomaly.severityLevel || 'medium'}
                      color={getSeverityColor(anomaly.severityLevel)}
                      size="small"
                    />
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Camera: {anomaly.cameraName || 'Unknown'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Time: {new Date(anomaly.timestamp || anomaly.createdAt).toLocaleString()}
                  </Typography>
                  
                  {anomaly.description && (
                    <Typography variant="body2" sx={{ mb: 2 }}>
                      {anomaly.description}
                    </Typography>
                  )}
                  
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="contained"
                      color="primary"
                      size="small"
                      onClick={() => handleAcknowledgeAnomaly(anomaly)}
                    >
                      Acknowledge
                    </Button>
                    {anomaly.videoUrl && (
                      <Button
                        variant="outlined"
                        size="small"
                        href={anomaly.videoUrl}
                        target="_blank"
                      >
                        View Video
                      </Button>
                    )}
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>

      {/* Assigned Areas Tab */}
      <TabPanel value={tabValue} index={2}>
        <Typography variant="h6" gutterBottom>
          Your Assigned Security Areas
        </Typography>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : assignedAreas.length === 0 ? (
          <Alert severity="info">
            No specific areas assigned. You have access to all security cameras in your jurisdiction.
          </Alert>
        ) : (
          <Grid container spacing={2}>
            {assignedAreas.map((area, index) => (
              <Grid item xs={12} md={6} key={index}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6" gutterBottom>
                    {area.name}
                  </Typography>
                  {area.description && (
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {area.description}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    Cameras: {area.cameras?.length || 0}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>

      {/* Messages Tab */}
      <TabPanel value={tabValue} index={3}>
        <Messaging />
      </TabPanel>

      {/* Acknowledge Anomaly Dialog */}
      <Dialog open={acknowledgeDialogOpen} onClose={() => setAcknowledgeDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Acknowledge Security Incident</DialogTitle>
        <DialogContent>
          {selectedAnomaly && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle1" gutterBottom>
                Incident: {selectedAnomaly.type || 'Security Incident'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Camera: {selectedAnomaly.cameraName || 'Unknown'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Time: {new Date(selectedAnomaly.timestamp || selectedAnomaly.createdAt).toLocaleString()}
              </Typography>
            </Box>
          )}
          
          <TextField
            autoFocus
            margin="dense"
            label="Acknowledgment Notes"
            type="text"
            fullWidth
            multiline
            rows={4}
            variant="outlined"
            value={acknowledgmentNotes}
            onChange={(e) => setAcknowledgmentNotes(e.target.value)}
            placeholder="Describe your response or actions taken..."
          />
          
          <FormControl fullWidth sx={{ mt: 2 }}>
            <InputLabel>Escalation Level</InputLabel>
            <Select
              value={escalationLevel}
              onChange={(e) => setEscalationLevel(e.target.value)}
              label="Escalation Level"
            >
              <MenuItem value="low">Low - Routine</MenuItem>
              <MenuItem value="medium">Medium - Requires Attention</MenuItem>
              <MenuItem value="high">High - Urgent Response</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleAcknowledgeSubmit} variant="contained" sx={{ color: '#FFFFFF' }}>
            Acknowledge
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SecurityOfficerDashboard; 