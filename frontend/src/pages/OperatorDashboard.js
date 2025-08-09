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
    <Container maxWidth={false}>
      <Paper sx={{ 
        background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden'
      }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs 
            value={tabValue} 
            onChange={handleTabChange} 
            sx={{
              '& .MuiTab-root': {
                fontWeight: 600,
                color: '#4a5568',
                '&.Mui-selected': {
                  color: '#1a365d',
                }
              },
              '& .MuiTabs-indicator': {
                backgroundColor: '#1a365d',
              }
            }}
          >
            <Tab label="Live Cameras" />
            <Tab label="Active Anomalies" />
            <Tab label="Messaging" />
          </Tabs>
        </Box>

        {tabValue === 0 && (
          <Box sx={{ p: 3 }}>
            <RoleCameraViewer />
          </Box>
        )}

        {tabValue === 1 && (
          <Box sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, color: '#1a202c' }}>
              Active Anomalies Requiring Attention
            </Typography>
            
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
              </Box>
            ) : activeAnomalies.length === 0 ? (
              <Alert severity="info" sx={{ mt: 2 }}>
                No active anomalies at this time. System is operating normally.
              </Alert>
            ) : (
              <Grid container spacing={2}>
                {activeAnomalies.map((anomaly) => (
                  <Grid item xs={12} md={6} key={anomaly._id}>
                    <Paper sx={{ 
                      p: 2,
                      background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)'
                    }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Typography variant="h6" sx={{ fontWeight: 600, color: '#1a202c' }}>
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
                        <Typography variant="body2" sx={{ mb: 2, color: '#64748b' }}>
                          {anomaly.description}
                        </Typography>
                      )}
                      
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          // variant="outlined"
                          size="small"
                          onClick={() => handleOpenAcknowledgeDialog(anomaly)}
                          sx={{
                            borderColor: '#3182ce',
                            color: '#3182ce',
                            '&:hover': {
                              borderColor: '#2d5a87',
                              backgroundColor: 'rgba(49, 130, 206, 0.08)',
                            }
                          }}
                        >
                          Acknowledge
                        </Button>
                      </Box>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>
        )}

        {tabValue === 2 && (
          <Box sx={{ p: 3 }}>
            <Messaging />
          </Box>
        )}
      </Paper>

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
            // variant="outlined"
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