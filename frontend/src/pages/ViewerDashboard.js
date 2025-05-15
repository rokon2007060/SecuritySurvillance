import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Tabs,
  Tab,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  IconButton
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  CameraEnhance as CameraIcon,
  Email as EmailIcon,
  PersonPin as PersonPinIcon,
  Fullscreen as FullscreenIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../context/UserContext';
import Messaging from '../components/Messaging';
import WebcamProcessor from '../components/WebcamProcessor';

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

const ViewerDashboard = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessibleCameras, setAccessibleCameras] = useState([]);
  const [passwordChangeDialog, setPasswordChangeDialog] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordChangeError, setPasswordChangeError] = useState(null);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const [fullscreenCamera, setFullscreenCamera] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch accessible cameras
        try {
          const camerasResponse = await axios.get(
            'http://localhost:5000/api/cameras/assigned',
            { headers: { 'x-auth-token': token } }
          );
          setAccessibleCameras(camerasResponse.data);
        } catch (cameraErr) {
          console.error('Error fetching camera data:', cameraErr);
          // Don't set a critical error - just show empty cameras list
          setAccessibleCameras([]);
        }
      } catch (err) {
        console.error('Error fetching viewer data:', err);
        setError('Failed to load data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleOpenPasswordChange = () => {
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    });
    setPasswordChangeError(null);
    setPasswordChangeSuccess(false);
    setPasswordChangeDialog(true);
  };
  
  const handlePasswordFormChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  const handlePasswordChangeSubmit = async () => {
    // Reset states
    setPasswordChangeError(null);
    setPasswordChangeSuccess(false);
    
    // Validate passwords
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordChangeError('New passwords do not match');
      return;
    }
    
    if (passwordForm.newPassword.length < 6) {
      setPasswordChangeError('New password must be at least 6 characters long');
      return;
    }
    
    try {
      setLoading(true);
      
      const token = localStorage.getItem('token');
      
      await axios.post(
        'http://localhost:5000/api/auth/change-password',
        {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        },
        { headers: { 'x-auth-token': token } }
      );
      
      // Success
      setPasswordChangeSuccess(true);
      
      // Close dialog after 2 seconds
      setTimeout(() => {
        setPasswordChangeDialog(false);
      }, 2000);
    } catch (err) {
      console.error('Error changing password:', err);
      setPasswordChangeError(
        err.response?.data?.msg || 'Failed to change password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };
  
  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    // Viewers just receive motion alerts but take no action
  };

  const toggleFullscreen = (cameraId) => {
    if (fullscreenCamera === cameraId) {
      setFullscreenCamera(null);
    } else {
      setFullscreenCamera(cameraId);
    }
  };

  if (loading && accessibleCameras.length === 0) {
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
              <FullscreenIcon />
            </IconButton>
          </Box>
          
          {accessibleCameras.map(camera => (
            camera._id === fullscreenCamera && (
              <Box key={camera._id} sx={{ flex: 1 }}>
                <WebcamProcessor
                  cameraId={camera._id}
                  type={camera.type}
                  ipAddress={camera.ipAddress}
                  streamConfig={camera.streamConfig}
                  onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                  isFullscreen={true}
                  onFullscreenToggle={() => toggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={false} // Viewers cannot record
                  allowPTZ={false} // Viewers cannot control PTZ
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
          <VisibilityIcon sx={{ mr: 1 }} />
          Viewer Dashboard
        </Typography>
        
        <Typography variant="subtitle1" color="textSecondary" gutterBottom sx={{ mb: 3 }}>
          Welcome back, {user?.firstName || user?.username || 'Viewer'}!
        </Typography>
        
        <Paper sx={{ mb: 3 }}>
          <Tabs
            value={selectedTab}
            onChange={(event, newValue) => {
              setSelectedTab(newValue);
            }}
            variant="fullWidth"
          >
            <Tab label="Live Feeds" />
            <Tab label="Recent Activity" />
          </Tabs>
        </Paper>
        
        {selectedTab === 0 && (
          <Grid container spacing={3}>
            {accessibleCameras.length === 0 ? (
              <Grid item xs={12}>
                <Alert severity="info">No cameras assigned to you. Please contact your administrator.</Alert>
              </Grid>
            ) : (
              accessibleCameras.map(camera => (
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
                      </Typography>
                      <IconButton onClick={() => toggleFullscreen(camera._id)} size="small">
                        <FullscreenIcon fontSize="small" />
                      </IconButton>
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
                        isFullscreen={false}
                        onFullscreenToggle={() => toggleFullscreen(camera._id)}
                        cameraLocation={camera.location}
                        allowRecording={false} // Viewers cannot record
                        allowPTZ={false} // Viewers cannot control PTZ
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
              ))
            )}
          </Grid>
        )}
        
        {selectedTab === 1 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recent Activity
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Viewers can only view camera feeds. Activity logs are not available to your role.
            </Typography>
          </Paper>
        )}
      </Box>
      
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3 }}>
        <Button 
          variant="outlined" 
          onClick={handleOpenPasswordChange}
          startIcon={<PersonPinIcon />}
        >
          Change Password
        </Button>
      </Box>
      
      {/* Password Change Dialog */}
      <Dialog open={passwordChangeDialog} onClose={() => setPasswordChangeDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Change Password</DialogTitle>
        <DialogContent>
          {passwordChangeError && (
            <Alert severity="error" sx={{ my: 2 }}>
              {passwordChangeError}
            </Alert>
          )}
          
          {passwordChangeSuccess && (
            <Alert severity="success" sx={{ my: 2 }}>
              Password changed successfully!
            </Alert>
          )}
          
          <TextField
            label="Current Password"
            name="currentPassword"
            type="password"
            value={passwordForm.currentPassword}
            onChange={handlePasswordFormChange}
            fullWidth
            margin="normal"
            required
          />
          
          <TextField
            label="New Password"
            name="newPassword"
            type="password"
            value={passwordForm.newPassword}
            onChange={handlePasswordFormChange}
            fullWidth
            margin="normal"
            required
          />
          
          <TextField
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            value={passwordForm.confirmPassword}
            onChange={handlePasswordFormChange}
            fullWidth
            margin="normal"
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordChangeDialog(false)}>Cancel</Button>
          <Button 
            onClick={handlePasswordChangeSubmit} 
            variant="contained" 
            color="primary"
            disabled={
              loading || 
              !passwordForm.currentPassword || 
              !passwordForm.newPassword ||
              !passwordForm.confirmPassword
            }
          >
            {loading ? <CircularProgress size={24} /> : 'Change Password'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ViewerDashboard; 