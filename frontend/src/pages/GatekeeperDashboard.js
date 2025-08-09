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
  VideoCall as VideoCallIcon,
  Videocam as VideocamIcon,
  Security as SecurityIcon,
  Add as AddIcon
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
      id={`gatekeeper-tabpanel-${index}`}
      aria-labelledby={`gatekeeper-tab-${index}`}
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

const GatekeeperDashboard = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch entrance alerts
        try {
          const alertsResponse = await axios.get(
            'http://localhost:5000/api/gatekeeper/alerts',
            { headers: { 'x-auth-token': token } }
          );
          setEntranceAlerts(alertsResponse.data);
        } catch (err) {
          console.warn('Could not fetch entrance alerts:', err);
          setEntranceAlerts([]);
        }
      } catch (err) {
        console.error('Error fetching gatekeeper data:', err);
        setError('Failed to load some data. Camera access should still be available.');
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
            value={selectedTab} 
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
            <Tab label="Entrance Monitoring" />
            <Tab label="Access Requests" />
            <Tab label="Live Cameras" />
            <Tab label="Messaging" />
          </Tabs>
        </Box>

        {selectedTab === 0 && (
          <Box sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, color: '#1a202c' }}>
              Entrance Alerts
            </Typography>
            
            {entranceAlerts.length === 0 ? (
              <Alert severity="info" sx={{ mt: 2 }}>
                No entrance alerts at this time.
              </Alert>
            ) : (
              <List>
                {entranceAlerts.map((alert, index) => (
                  <Paper 
                    key={alert._id || index} 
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
                          <MeetingRoomIcon sx={{ mr: 1, color: '#e53e3e' }} />
                          <Typography variant="h6" sx={{ fontWeight: 600, color: '#1a202c' }}>
                            {alert.type}
                          </Typography>
                          <Chip 
                            label={alert.status} 
                            size="small" 
                            color={getAlertStatusColor(alert.status)}
                            sx={{ ml: 1 }}
                          />
                        </Box>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Location: {alert.location} | Time: {new Date(alert.timestamp).toLocaleString()}
                        </Typography>
                        {alert.description && (
                          <Typography variant="body2" sx={{ mt: 1, color: '#64748b' }}>
                            {alert.description}
                          </Typography>
                        )}
                      </Box>
                      <Button
                        // variant="outlined"
                        size="small"
                        onClick={() => handleAcknowledgeAlert(alert._id)}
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
        )}

        {selectedTab === 1 && (
          <Box sx={{ p: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
              <Typography variant="h6" sx={{ fontWeight: 600, color: '#1a202c' }}>
                Access Requests
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={handleNewAccessRequest}
                sx={{
                  background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
                  color: '#FFFFFF',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
                    color: '#FFFFFF',
                    transform: 'translateY(-1px)',
                    boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
                  }
                }}
              >
                New Request
              </Button>
            </Box>
          </Box>
        )}

        {selectedTab === 2 && (
          <Box sx={{ p: 3 }}>
            <RoleCameraViewer />
          </Box>
        )}

        {selectedTab === 3 && (
          <Box sx={{ p: 3 }}>
            <Messaging />
          </Box>
        )}
      </Paper>

      {/* Access Request Dialog */}
      <Dialog open={accessRequestDialogOpen} onClose={() => setAccessRequestDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Access Request</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" gutterBottom sx={{ mt: 1 }}>
            Submit a new access request for visitors or temporary access.
          </Typography>
          
          <TextField
            autoFocus
            margin="dense"
            name="name"
            label="Visitor Name"
            type="text"
            fullWidth
            // variant="outlined"
            value={accessRequest.name}
            onChange={handleInputChange}
            sx={{ mb: 2 }}
          />
          
          <TextField
            margin="dense"
            name="id"
            label="ID Number / Badge"
            type="text"
            fullWidth
            // variant="outlined"
            value={accessRequest.id}
            onChange={handleInputChange}
            sx={{ mb: 2 }}
          />
          
          <TextField
            margin="dense"
            name="reason"
            label="Reason for Access"
            type="text"
            fullWidth
            multiline
            rows={3}
            // variant="outlined"
            value={accessRequest.reason}
            onChange={handleInputChange}
            sx={{ mb: 2 }}
          />
          
          <FormControlLabel
            control={
              <Switch
                checked={accessRequest.isPreApproved}
                onChange={handleSwitchChange}
                color="primary"
              />
            }
            label="Pre-approved by supervisor"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccessRequestDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmitRequest} variant="contained" sx={{ color: '#FFFFFF' }}>
            Submit Request
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default GatekeeperDashboard; 