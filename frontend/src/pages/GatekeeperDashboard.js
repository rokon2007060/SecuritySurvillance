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
  Security as SecurityIcon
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
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" gutterBottom display="flex" alignItems="center">
            <MeetingRoomIcon sx={{ mr: 1 }} />
            Gatekeeper Dashboard
          </Typography>
          
          <Typography variant="subtitle1" color="textSecondary" gutterBottom>
            Welcome, {user?.firstName || user?.username || 'Gatekeeper'} | Current Time: {currentTime.toLocaleString()}
          </Typography>
        </Box>
        
        <Button
          variant="contained"
          color="primary"
          onClick={handleNewAccessRequest}
          startIcon={<SecurityIcon />}
        >
          New Access Request
        </Button>
      </Box>
      
      <Box sx={{ mb: 4 }}>
        <Tabs value={selectedTab} onChange={handleTabChange}>
          <Tab label="Gate Cameras" icon={<VideocamIcon />} iconPosition="start" />
          <Tab 
            label={`Entrance Alerts (${entranceAlerts.length})`} 
            icon={<WarningIcon />} 
            iconPosition="start" 
          />
          <Tab label="Messages" icon={<MessageIcon />} iconPosition="start" />
        </Tabs>
      </Box>
      
      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Gate Cameras Tab */}
      <TabPanel value={selectedTab} index={0}>
        <RoleCameraViewer />
      </TabPanel>

      {/* Entrance Alerts Tab */}
      <TabPanel value={selectedTab} index={1}>
        <Typography variant="h6" gutterBottom>
          Entrance Security Alerts
        </Typography>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : entranceAlerts.length === 0 ? (
          <Alert severity="success">
            No entrance alerts at this time. All entries are secure.
          </Alert>
        ) : (
          <Grid container spacing={2}>
            {entranceAlerts.map((alert) => (
              <Grid item xs={12} md={6} key={alert._id}>
                <Paper sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Typography variant="h6">
                      {alert.type || 'Entrance Alert'}
                    </Typography>
                    <Chip
                      label={alert.status || 'new'}
                      color={getAlertStatusColor(alert.status)}
                      size="small"
                    />
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Location: {alert.location || 'Main Gate'}
                  </Typography>
                  
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Time: {new Date(alert.timestamp || alert.createdAt).toLocaleString()}
                  </Typography>
                  
                  {alert.description && (
                    <Typography variant="body2" sx={{ mb: 2 }}>
                      {alert.description}
                    </Typography>
                  )}
                  
                  {alert.status === 'new' && (
                    <Button
                      variant="contained"
                      color="primary"
                      size="small"
                      onClick={() => handleAcknowledgeAlert(alert._id)}
                      startIcon={<CheckCircleIcon />}
                    >
                      Acknowledge
                    </Button>
                  )}
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>

      {/* Messages Tab */}
      <TabPanel value={selectedTab} index={2}>
        <Messaging />
      </TabPanel>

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
            variant="outlined"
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
            variant="outlined"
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
            variant="outlined"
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