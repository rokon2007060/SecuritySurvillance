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

        <TabPanel value={tabValue} index={0}>
          <RoleCameraViewer />
        </TabPanel>

        <TabPanel value={tabValue} index={1}>
          <Box>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, color: '#1a202c' }}>
              Active Anomalies
            </Typography>
            
            {activeAnomalies.length === 0 ? (
              <Alert severity="info" sx={{ mt: 2 }}>
                No active anomalies at this time.
              </Alert>
            ) : (
              <List>
                {activeAnomalies.map((anomaly, index) => (
                  <Paper 
                    key={anomaly._id || index} 
                    sx={{ 
                      mb: 2, 
                      p: 2,
                      background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)'
                    }}
                  >
                    <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                      <Box flex={1}>
                        <Box display="flex" alignItems="center" mb={1}>
                          <SecurityIcon sx={{ mr: 1, color: '#e53e3e' }} />
                          <Typography variant="h6" sx={{ fontWeight: 600, color: '#1a202c' }}>
                            {anomaly.type}
                          </Typography>
                          <Chip 
                            label={anomaly.severity} 
                            size="small" 
                            color={getSeverityColor(anomaly.severity)}
                            sx={{ ml: 1 }}
                          />
                        </Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Camera: {anomaly.cameraName} | Location: {anomaly.cameraLocation}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Time: {new Date(anomaly.timestamp).toLocaleString()}
                        </Typography>
                        {anomaly.description && (
                          <Typography variant="body2" sx={{ mt: 1, color: '#64748b' }}>
                            {anomaly.description}
                          </Typography>
                        )}
                      </Box>
                      <Button
                        // variant="outlined"
                        size="small"
                        onClick={() => handleAcknowledgeAnomaly(anomaly)}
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
                ))}
              </List>
            )}
          </Box>
        </TabPanel>

        <TabPanel value={tabValue} index={2}>
          <Messaging />
        </TabPanel>
      </Paper>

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
            // variant="outlined"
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