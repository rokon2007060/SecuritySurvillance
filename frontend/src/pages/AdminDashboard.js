import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Container, 
  Paper, 
  Grid, 
  Button,
  Alert,
  Divider,
  Chip,
  Card,
  CardContent,
  CardActions
} from '@mui/material';
import { 
  Add as AddIcon, 
  Person as PersonIcon,
  Videocam as VideocamIcon,
  Notifications as NotificationsIcon,
  Settings as SettingsIcon,
  Security as SecurityIcon,
  Timeline as TimelineIcon,
  History as HistoryIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useLocation, useNavigate } from 'react-router-dom';

// Import Admin Components
import UserManagement from '../components/admin/UserManagement';
import CameraManagement from '../components/admin/CameraManagement';
import CameraAssignment from '../components/admin/CameraAssignment';
import TestAlertPanel from '../components/admin/TestAlertPanel';

// We'll implement these other components later
const SystemSettings = () => <Box p={3}><Typography>System Settings</Typography></Box>;
const ActivityLogs = () => <Box p={3}><Typography>Activity Logs</Typography></Box>;
const Analytics = () => <Box p={3}><Typography>Analytics & Reports</Typography></Box>;

const AdminDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState('dashboard');
  const [users, setUsers] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [cameraAssignments, setCameraAssignments] = useState([]);
  const [alertConfig, setAlertConfig] = useState({
    alertThresholds: {
      violence: 0.6,
      unauthorized_access: 0.7,
      suspicious_behavior: 0.65,
      loitering: 0.6,
      distress: 0.7
    },
    notificationSettings: {
      enableEmail: true,
      enableSMS: true,
      enablePush: true,
      adminAlwaysNotified: true,
    }
  });
  
  // Add system statistics state
  const [systemStats, setSystemStats] = useState({
    counts: {
      users: 0,
      cameras: 0,
      anomalies: 0
    },
    system: {
      status: 'Online',
      uptime: '0h 0m',
      version: '1.0.0'
    },
    anomalyStats: [],
    cameraStats: [],
    notificationStats: []
  });
  
  // Alert/notification
  const [alertMessage, setAlertMessage] = useState(null);
  const [alertSeverity, setAlertSeverity] = useState('info');

  // For live camera feeds (new)
  const [liveCameras, setLiveCameras] = useState([]);
  
  // Parse the current path to determine which view to show
  useEffect(() => {
    const path = location.pathname;
    
    if (path.includes('users')) {
      setActiveView('users');
    } else if (path.includes('cameras')) {
      setActiveView('cameras');
    } else if (path.includes('settings')) {
      setActiveView('settings');
    } else if (path.includes('activity')) {
      setActiveView('activity');
    } else if (path.includes('analytics')) {
      setActiveView('analytics');
    } else if (path.includes('assignments')) {
      setActiveView('assignments');
    } else if (path.includes('test-alerts')) {
      setActiveView('test-alerts');
    } else {
      setActiveView('dashboard');
    }
  }, [location]);
  
  // Fetch data
  useEffect(() => {
    const loadData = () => {
      fetchUsers();
      fetchCameras();
      fetchCameraAssignments();
      fetchAlertConfig();
      fetchSystemStats();
    };
    
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  const fetchUsers = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/users', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Handle different response structures
      let usersData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        usersData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        usersData = response.data;
      } else if (response.data && Array.isArray(response.data.users)) {
        // Nested users array
        usersData = response.data.users;
      } else {
        // Fallback to empty array
        usersData = [];
        console.warn('Unexpected users API response structure:', response.data);
      }
      
      // Ensure users is always an array
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (error) {
      console.error('Error fetching users:', error);
      // Set empty array on error to prevent crashes
      setUsers([]);
      showAlert('Error fetching users: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const fetchCameras = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/camera-management', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Handle different response structures
      let camerasData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        camerasData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        camerasData = response.data;
      } else if (response.data && Array.isArray(response.data.cameras)) {
        // Nested cameras array
        camerasData = response.data.cameras;
      } else {
        // Fallback to empty array
        camerasData = [];
        console.warn('Unexpected camera API response structure:', response.data);
      }
      
      // Ensure cameras is always an array
      const camerasArray = Array.isArray(camerasData) ? camerasData : [];
      setCameras(camerasArray);
      // Also set the cameras for live feeds
      setLiveCameras(camerasArray);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      // Set empty arrays on error to prevent crashes
      setCameras([]);
      setLiveCameras([]);
      showAlert('Error fetching cameras: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const fetchCameraAssignments = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/camera-assignments', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Handle different response structures
      let assignmentsData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        assignmentsData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        assignmentsData = response.data;
      } else if (response.data && Array.isArray(response.data.assignments)) {
        // Nested assignments array
        assignmentsData = response.data.assignments;
      } else {
        // Fallback to empty array
        assignmentsData = [];
        console.warn('Unexpected assignments API response structure:', response.data);
      }
      
      // Ensure assignments is always an array
      setCameraAssignments(Array.isArray(assignmentsData) ? assignmentsData : []);
    } catch (error) {
      console.error('Error fetching camera assignments:', error);
      // Set empty array on error to prevent crashes
      setCameraAssignments([]);
      showAlert('Error fetching camera assignments: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const fetchAlertConfig = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/alert-config', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      setAlertConfig(response.data);
    } catch (error) {
      console.error('Error fetching alert config:', error);
      showAlert('Error fetching alert configuration: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Add function to fetch system statistics
  const fetchSystemStats = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/statistics', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Ensure system property exists in the data
      const data = response.data;
      if (!data.system) {
        data.system = {
          status: 'Online',
          uptime: '0h 0m',
          version: '1.0.0'
        };
      }
      
      setSystemStats(data);
    } catch (error) {
      console.error('Error fetching system statistics:', error);
      showAlert('Error fetching system statistics: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Helper function to show alerts
  const showAlert = (message, severity = 'info') => {
    setAlertMessage(message);
    setAlertSeverity(severity);
    setTimeout(() => {
      setAlertMessage(null);
    }, 5000);
  };

  // Helper function to navigate between views
  const navigateTo = (view) => {
    setActiveView(view);
    navigate(`/admin-dashboard${view === 'dashboard' ? '' : '/' + view}`);
  };

  // Dashboard overview with key stats
  const DashboardOverview = () => (
    <Box p={3}>
      <Typography variant="h5" gutterBottom sx={{ 
        fontWeight: 700, 
        color: '#1a202c',
        mb: 3
      }}>
        Admin Dashboard
      </Typography>
      
      {alertMessage && (
        <Alert severity={alertSeverity} sx={{ mb: 3 }}>{alertMessage}</Alert>
      )}
      
      <Grid container spacing={3}>
        {/* User Stats */}
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }
          }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom sx={{ fontWeight: 500 }}>
                    Users
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a202c' }}>
                    {systemStats.counts?.users || 0}
                  </Typography>
                </Box>
                <PersonIcon sx={{ fontSize: 48, color: '#1a365d' }} />
              </Box>
              <Divider sx={{ my: 1 }} />
              <Box display="flex" justifyContent="space-between">
                <Chip 
                  label={`${systemStats.counts?.users || 0} Active`} 
                  size="small" 
                  color="success" 
                  // variant="outlined" 
                />
              </Box>
            </CardContent>
            <CardActions>
              <Button 
                size="small" 
                onClick={() => navigateTo('users')}
                sx={{ color: '#1a365d', fontWeight: 600 }}
              >
                Manage Users
              </Button>
            </CardActions>
          </Card>
        </Grid>
        
        {/* Camera Stats */}
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }
          }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom sx={{ fontWeight: 500 }}>
                    Cameras
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a202c' }}>
                    {systemStats.counts?.cameras || 0}
                  </Typography>
                </Box>
                <VideocamIcon sx={{ fontSize: 48, color: '#1a365d' }} />
              </Box>
              <Divider sx={{ my: 1 }} />
              <Box display="flex" justifyContent="space-between">
                <Chip 
                  label={`${systemStats.counts?.cameras || 0} Online`} 
                  size="small" 
                  color="success" 
                  // variant="outlined" 
                />
              </Box>
            </CardContent>
            <CardActions>
              <Button 
                size="small" 
                onClick={() => navigateTo('cameras')}
                sx={{ color: '#1a365d', fontWeight: 600 }}
              >
                Manage Cameras
              </Button>
            </CardActions>
          </Card>
        </Grid>
        
        {/* Anomaly Stats */}
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }
          }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom sx={{ fontWeight: 500 }}>
                    Anomalies
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: '#1a202c' }}>
                    {systemStats.counts?.anomalies || 0}
                  </Typography>
                </Box>
                <NotificationsIcon sx={{ fontSize: 48, color: '#e53e3e' }} />
              </Box>
              <Divider sx={{ my: 1 }} />
              <Box display="flex" justifyContent="space-between">
                <Chip 
                  label={`${systemStats.counts?.anomalies || 0} Today`} 
                  size="small" 
                  color="warning" 
                  // variant="outlined" 
                />
              </Box>
            </CardContent>
            <CardActions>
              <Button 
                size="small" 
                onClick={() => navigateTo('analytics')}
                sx={{ color: '#1a365d', fontWeight: 600 }}
              >
                View Analytics
              </Button>
            </CardActions>
          </Card>
        </Grid>
        
        {/* System Status */}
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ 
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            }
          }}>
            <CardContent>
              <Box display="flex" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom sx={{ fontWeight: 500 }}>
                    System
                  </Typography>
                  <Typography variant="h6" noWrap sx={{ fontWeight: 600, color: '#1a202c' }}>
                    {systemStats.system?.status || 'Online'}
                  </Typography>
                </Box>
                <SettingsIcon sx={{ fontSize: 48, color: '#1a365d' }} />
              </Box>
              <Divider sx={{ my: 1 }} />
              <Box display="flex" justifyContent="space-between">
                <Chip 
                  label={`Uptime: ${systemStats.system?.uptime || '0h 0m'}`} 
                  size="small" 
                  color="primary" 
                  // variant="outlined" 
                />
                <Chip 
                  label={`v${systemStats.system?.version || '1.0.0'}`} 
                  size="small" 
                  // variant="outlined" 
                />
              </Box>
            </CardContent>
            <CardActions>
              <Button 
                size="small" 
                onClick={() => navigateTo('settings')}
                sx={{ color: '#1a365d', fontWeight: 600 }}
              >
                System Settings
              </Button>
            </CardActions>
          </Card>
        </Grid>
      </Grid>
      
      <Typography variant="h6" sx={{ mt: 4, mb: 2, fontWeight: 600, color: '#1a202c' }}>
        Quick Actions
      </Typography>
      
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="primary" 
            fullWidth 
            startIcon={<PersonIcon />}
            onClick={() => navigateTo('users')}
            sx={{
              background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
              }
            }}
          >
            Add User
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="primary" 
            fullWidth 
            startIcon={<VideocamIcon />}
            onClick={() => navigateTo('cameras')}
            sx={{
              background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
              }
            }}
          >
            Add Camera
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="primary" 
            fullWidth 
            startIcon={<TimelineIcon />}
            onClick={() => navigateTo('analytics')}
            sx={{
              background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
              }
            }}
          >
            Analytics
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="primary" 
            fullWidth 
            startIcon={<HistoryIcon />}
            onClick={() => navigateTo('activity')}
            sx={{
              background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
              }
            }}
          >
            View Logs
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="primary" 
            fullWidth 
            startIcon={<SecurityIcon />}
            onClick={() => navigateTo('settings')}
            sx={{
              background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
              }
            }}
          >
            Security
          </Button>
        </Grid>
        <Grid item xs={12} sm={6} md={4} lg={2}>
          <Button 
            variant="contained" 
            color="warning" 
            fullWidth 
            startIcon={<WarningIcon />}
            onClick={() => navigateTo('test-alerts')}
            sx={{
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              '&:hover': {
                background: 'linear-gradient(135deg, #FBBF24 0%, #F59E0B 100%)',
                transform: 'translateY(-1px)',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)',
              }
            }}
          >
            Test Alerts
          </Button>
        </Grid>
      </Grid>
    </Box>
  );

  // Render the appropriate component based on activeView
  const renderActiveView = () => {
    switch (activeView) {
      case 'users':
        return <UserManagement />;
      case 'cameras':
        return <CameraManagement />;
      case 'settings':
        return <SystemSettings />;
      case 'activity':
        return <ActivityLogs />;
      case 'analytics':
        return <Analytics />;
      case 'assignments':
        return <CameraAssignment />;
      case 'test-alerts':
        return <TestAlertPanel />;
      case 'dashboard':
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <Container maxWidth={false}>
      <Paper sx={{ mt: 2, p: 2, background: '#FFFFFF', border: '1px solid #E2E8F0' }}>
        {renderActiveView()}
      </Paper>
    </Container>
  );
};

export default AdminDashboard; 