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
import RoleCameraViewer from '../components/RoleCameraViewer';

const OperatorDashboard = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeAnomalies, setActiveAnomalies] = useState([]);
  const [tabValue, setTabValue] = useState(0);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [acknowledgmentNotes, setAcknowledgmentNotes] = useState('');
  const [acknowledgeDialogOpen, setAcknowledgeDialogOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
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
        setError('Failed to load dashboard data. Camera access should still be available.');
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

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'success';
      default: return 'default';
    }
  };
  
  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <CameraIcon sx={{ mr: 1 }} />
        Operator Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome, {user?.firstName || user?.username || 'Operator'}
      </Typography>
      
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between' }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Camera System" icon={<VideocamIcon />} iconPosition="start" />
          <Tab 
            label={`Active Anomalies (${activeAnomalies.length})`} 
            icon={<WarningIcon />} 
            iconPosition="start" 
          />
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
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Camera System Tab */}
      {tabValue === 0 && (
        <Box>
          <RoleCameraViewer />
        </Box>
      )}

      {/* Active Anomalies Tab */}
      {tabValue === 1 && (
        <Box>
          <Typography variant="h6" gutterBottom>
            Active Anomalies Requiring Attention
          </Typography>
          
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : activeAnomalies.length === 0 ? (
            <Alert severity="success">
              No active anomalies at this time. System is operating normally.
            </Alert>
          ) : (
            <Grid container spacing={2}>
              {activeAnomalies.map((anomaly) => (
                <Grid item xs={12} md={6} key={anomaly._id}>
                  <Paper sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                      <Typography variant="h6">
                        {anomaly.type || 'System Anomaly'}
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
                        onClick={() => handleOpenAcknowledgeDialog(anomaly)}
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
        </Box>
      )}

      {/* Messages Tab */}
      {tabValue === 2 && (
        <Box>
          <Messaging />
        </Box>
      )}

      {/* Acknowledge Anomaly Dialog */}
      <Dialog open={acknowledgeDialogOpen} onClose={() => setAcknowledgeDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Acknowledge Anomaly</DialogTitle>
        <DialogContent>
          {selectedAnomaly && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle1" gutterBottom>
                {selectedAnomaly.type || 'System Anomaly'}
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
            label="Notes (Optional)"
            type="text"
            fullWidth
            multiline
            rows={3}
            variant="outlined"
            value={acknowledgmentNotes}
            onChange={(e) => setAcknowledgmentNotes(e.target.value)}
            placeholder="Add any relevant notes about this anomaly..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleAcknowledgeAnomaly} variant="contained" sx={{ color: '#FFFFFF' }}>
            Acknowledge
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default OperatorDashboard; 