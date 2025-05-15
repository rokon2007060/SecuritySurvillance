import React, { useState, useEffect } from 'react';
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
  Switch
} from '@mui/material';
import {
  MeetingRoom as MeetingRoomIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Block as BlockIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../context/UserContext';

const GatekeeperDashboard = () => {
  const { user } = useUser();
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

    return () => clearInterval(timer);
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
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <MeetingRoomIcon sx={{ mr: 1 }} />
        Gatekeeper Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome back, {user?.firstName || user?.username || 'Gatekeeper'}! Current time: {currentTime.toLocaleTimeString()}
      </Typography>
      
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">Entry Points Overview</Typography>
        <Button 
          variant="contained" 
          color="primary"
          onClick={handleNewAccessRequest}
        >
          New Access Request
        </Button>
      </Box>
      
      <Grid container spacing={3}>
        {gateCameras.map(camera => (
          <Grid item xs={12} md={6} key={camera._id}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                {camera.name}
                <Chip 
                  label={camera.status} 
                  color={camera.status === 'active' ? 'success' : 'error'}
                  size="small"
                  sx={{ ml: 2 }}
                />
              </Typography>
              
              <Typography variant="body2" color="textSecondary" paragraph>
                Location: {camera.location}
              </Typography>
              
              <Box sx={{ height: '180px', backgroundColor: '#111', display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 2 }}>
                <Typography variant="body2" color="textSecondary">
                  Camera Feed Placeholder
                </Typography>
              </Box>
              
              <Button 
                variant="outlined" 
                fullWidth 
                onClick={() => navigate(`/cameras?id=${camera._id}`)}
              >
                View Live Feed
              </Button>
            </Paper>
          </Grid>
        ))}
      </Grid>
      
      <Box sx={{ mt: 4 }}>
        <Typography variant="h6" gutterBottom display="flex" alignItems="center">
          <WarningIcon sx={{ mr: 1 }} />
          Recent Entry Alerts
        </Typography>
        
        <Paper>
          {entranceAlerts.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Alert severity="info">No recent entrance alerts</Alert>
            </Box>
          ) : (
            <List>
              {entranceAlerts.map((alert, index) => (
                <React.Fragment key={alert._id}>
                  <ListItem>
                    <ListItemText
                      primary={alert.type}
                      secondary={
                        <>
                          <Typography component="span" variant="body2" color="textPrimary">
                            {alert.location} - {new Date(alert.timestamp).toLocaleString()}
                          </Typography>
                          <br />
                          {alert.description}
                        </>
                      }
                    />
                    <ListItemSecondaryAction>
                      <Chip 
                        label={alert.status} 
                        color={getAlertStatusColor(alert.status)}
                        size="small"
                        sx={{ mr: 1 }}
                      />
                      {alert.status === 'new' && (
                        <IconButton 
                          edge="end" 
                          color="primary"
                          onClick={() => handleAcknowledgeAlert(alert._id)}
                        >
                          <CheckCircleIcon />
                        </IconButton>
                      )}
                    </ListItemSecondaryAction>
                  </ListItem>
                  {index < entranceAlerts.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </Paper>
      </Box>
      
      {/* Access Request Dialog */}
      <Dialog open={accessRequestDialogOpen} onClose={() => setAccessRequestDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Access Request</DialogTitle>
        <DialogContent>
          <TextField
            label="Visitor Name"
            name="name"
            value={accessRequest.name}
            onChange={handleInputChange}
            fullWidth
            margin="normal"
            required
          />
          
          <TextField
            label="ID Number"
            name="id"
            value={accessRequest.id}
            onChange={handleInputChange}
            fullWidth
            margin="normal"
            required
          />
          
          <TextField
            label="Reason for Visit"
            name="reason"
            value={accessRequest.reason}
            onChange={handleInputChange}
            multiline
            rows={3}
            fullWidth
            margin="normal"
            required
          />
          
          <FormControlLabel
            control={
              <Switch
                checked={accessRequest.isPreApproved}
                onChange={handleSwitchChange}
                color="primary"
              />
            }
            label="Pre-approved visitor"
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccessRequestDialogOpen(false)}>Cancel</Button>
          <Button 
            onClick={handleSubmitRequest} 
            variant="contained" 
            color="primary"
            disabled={!accessRequest.name || !accessRequest.id || !accessRequest.reason}
          >
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default GatekeeperDashboard; 