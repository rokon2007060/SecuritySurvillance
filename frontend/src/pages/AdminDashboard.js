import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Tabs, 
  Tab, 
  Typography, 
  Container, 
  Paper, 
  Grid, 
  Table, 
  TableBody, 
  TableCell, 
  TableContainer, 
  TableHead, 
  TableRow,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Alert,
  Slider,
  Switch,
  FormControlLabel,
  Divider,
  Chip
} from '@mui/material';
import { 
  Add as AddIcon, 
  Edit as EditIcon, 
  Delete as DeleteIcon,
  Person as PersonIcon,
  Videocam as VideocamIcon,
  Notifications as NotificationsIcon,
  Settings as SettingsIcon,
  Security as SecurityIcon,
  Message as MessageIcon,
  Fullscreen as FullscreenIcon
} from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../components/WebcamProcessor';
import Messaging from '../components/Messaging';

// TabPanel component for tab content
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`admin-tabpanel-${index}`}
      aria-labelledby={`admin-tab-${index}`}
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

const AdminDashboard = () => {
  const [tabValue, setTabValue] = useState(0);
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
    anomalyStats: [],
    cameraStats: [],
    notificationStats: []
  });
  
  // User management dialog state
  const [userDialog, setUserDialog] = useState(false);
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'viewer',
    firstName: '',
    lastName: '',
    phone: ''
  });
  const [editMode, setEditMode] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  
  // Camera assignment dialog state
  const [assignmentDialog, setAssignmentDialog] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({
    userId: '',
    cameraId: '',
    accessLevel: 'view'
  });
  
  // Alert/notification
  const [alertMessage, setAlertMessage] = useState(null);
  const [alertSeverity, setAlertSeverity] = useState('info');

  // For live camera feeds (new)
  const [fullscreenCamera, setFullscreenCamera] = useState(null);
  const [liveCameras, setLiveCameras] = useState([]);
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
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
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
      showAlert('Error fetching users: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const fetchCameras = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/cameras', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      setCameras(response.data);
      // Also set the cameras for live feeds
      setLiveCameras(response.data);
    } catch (error) {
      console.error('Error fetching cameras:', error);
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
      setCameraAssignments(response.data);
    } catch (error) {
      console.error('Error fetching camera assignments:', error);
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
      setSystemStats(response.data);
    } catch (error) {
      console.error('Error fetching system statistics:', error);
      showAlert('Error fetching system statistics: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // User management functions
  const openAddUserDialog = () => {
    setUserForm({
      username: '',
      email: '',
      password: '',
      role: 'viewer',
      firstName: '',
      lastName: '',
      phone: ''
    });
    setEditMode(false);
    setUserDialog(true);
  };
  
  const openEditUserDialog = (user) => {
    setUserForm({
      username: user.username,
      email: user.email,
      password: '',
      role: user.role,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || ''
    });
    setSelectedUserId(user._id);
    setEditMode(true);
    setUserDialog(true);
  };
  
  const handleUserFormChange = (e) => {
    setUserForm({
      ...userForm,
      [e.target.name]: e.target.value
    });
  };
  
  const submitUserForm = async () => {
    try {
      if (editMode) {
        // Update existing user
        await axios.put(`http://localhost:5000/api/admin/users/${selectedUserId}`, {
          role: userForm.role,
          firstName: userForm.firstName,
          lastName: userForm.lastName,
          phone: userForm.phone
        }, {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        });
        showAlert('User updated successfully', 'success');
      } else {
        // Create new user
        await axios.post('http://localhost:5000/api/admin/users', userForm, {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        });
        showAlert('User created successfully', 'success');
      }
      
      // Refresh users list
      fetchUsers();
      setUserDialog(false);
    } catch (error) {
      console.error('Error saving user:', error);
      showAlert('Error saving user: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const deleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) {
      return;
    }
    
    try {
      await axios.delete(`http://localhost:5000/api/admin/users/${userId}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      showAlert('User deleted successfully', 'success');
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      showAlert('Error deleting user: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Camera assignment functions
  const openAssignmentDialog = () => {
    setAssignmentForm({
      userId: '',
      cameraId: '',
      accessLevel: 'view'
    });
    setAssignmentDialog(true);
  };
  
  const handleAssignmentFormChange = (e) => {
    setAssignmentForm({
      ...assignmentForm,
      [e.target.name]: e.target.value
    });
  };
  
  const submitAssignmentForm = async () => {
    try {
      await axios.post('http://localhost:5000/api/admin/camera-assignments', assignmentForm, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      showAlert('Camera assigned successfully', 'success');
      fetchCameraAssignments();
      setAssignmentDialog(false);
    } catch (error) {
      console.error('Error assigning camera:', error);
      showAlert('Error assigning camera: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  const removeAssignment = async (userId, cameraId) => {
    if (!window.confirm('Are you sure you want to remove this camera assignment?')) {
      return;
    }
    
    try {
      await axios.delete(`http://localhost:5000/api/admin/camera-assignments/${userId}/${cameraId}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      showAlert('Camera assignment removed successfully', 'success');
      fetchCameraAssignments();
    } catch (error) {
      console.error('Error removing assignment:', error);
      showAlert('Error removing assignment: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Alert config functions
  const handleThresholdChange = (event, newValue, threshold) => {
    setAlertConfig({
      ...alertConfig,
      alertThresholds: {
        ...alertConfig.alertThresholds,
        [threshold]: newValue
      }
    });
  };
  
  const handleNotificationSettingChange = (event) => {
    setAlertConfig({
      ...alertConfig,
      notificationSettings: {
        ...alertConfig.notificationSettings,
        [event.target.name]: event.target.checked
      }
    });
  };
  
  const saveAlertConfig = async () => {
    try {
      await axios.put('http://localhost:5000/api/admin/alert-thresholds', alertConfig.alertThresholds, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      showAlert('Alert configuration saved successfully', 'success');
    } catch (error) {
      console.error('Error saving alert config:', error);
      showAlert('Error saving alert configuration: ' + (error.response?.data?.msg || error.message), 'error');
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

  // New function to handle fullscreen toggle (for live feeds)
  const handleToggleFullscreen = (cameraId) => {
    setFullscreenCamera(fullscreenCamera === cameraId ? null : cameraId);
  };

  // New function to handle motion detected events
  const handleMotionDetected = (cameraId, data) => {
    console.log(`Motion detected on camera ${cameraId}`, data);
    // Admin can see alerts but doesn't need special handling here
  };

  return (
    <Container maxWidth="xl">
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
              onClick={() => handleToggleFullscreen(null)}
              sx={{ color: 'white', backgroundColor: 'rgba(0,0,0,0.5)' }}
            >
              <FullscreenIcon />
            </IconButton>
          </Box>
          
          {liveCameras.map(camera => (
            camera._id === fullscreenCamera && (
              <Box key={camera._id} sx={{ flex: 1 }}>
                <WebcamProcessor
                  cameraId={camera._id}
                  type={camera.type}
                  ipAddress={camera.ipAddress}
                  streamConfig={camera.streamConfig}
                  onMotionDetected={(data) => handleMotionDetected(camera._id, data)}
                  onRecordingStart={() => console.log('Recording started on:', camera._id)}
                  onRecordingStop={(data) => console.log('Recording stopped:', data)}
                  isFullscreen={true}
                  onFullscreenToggle={() => handleToggleFullscreen(camera._id)}
                  cameraLocation={camera.location}
                  allowRecording={true}  // Admins can record
                  allowPTZ={true}        // Admins can control PTZ
                />
              </Box>
            )
          ))}
        </Box>
      )}

      <Typography variant="h4" component="h1" gutterBottom sx={{ my: 3 }}>
        <SecurityIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
        Admin Dashboard
      </Typography>
      
      {alertMessage && (
        <Alert severity={alertSeverity} sx={{ mb: 2 }}>{alertMessage}</Alert>
      )}
      
      <Paper sx={{ width: '100%', mb: 2 }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tabValue} onChange={handleTabChange} aria-label="admin tabs">
            <Tab label="User Management" icon={<PersonIcon />} iconPosition="start" />
            <Tab label="Camera Assignments" icon={<VideocamIcon />} iconPosition="start" />
            <Tab label="Live Feeds" icon={<VideocamIcon />} iconPosition="start" />
            <Tab label="Alert Configuration" icon={<NotificationsIcon />} iconPosition="start" />
            <Tab label="System Settings" icon={<SettingsIcon />} iconPosition="start" />
            <Tab label="Statistics" icon={<SecurityIcon />} iconPosition="start" />
            <Tab label="Messaging" icon={<MessageIcon />} iconPosition="start" />
          </Tabs>
        </Box>
        
        {/* User Management Tab */}
        <TabPanel value={tabValue} index={0}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button 
              variant="contained" 
              startIcon={<AddIcon />}
              onClick={openAddUserDialog}
            >
              Add User
            </Button>
          </Box>
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Username</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Full Name</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user._id}>
                    <TableCell>{user.username}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Chip 
                        label={user.role} 
                        color={
                          user.role === 'admin' ? 'error' : 
                          user.role === 'operator' ? 'primary' :
                          user.role === 'gatekeeper' ? 'warning' :
                          user.role === 'reviewer' ? 'success' : 'default'
                        }
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={user.status} 
                        color={user.status === 'active' ? 'success' : 'error'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{`${user.firstName || ''} ${user.lastName || ''}`}</TableCell>
                    <TableCell>
                      <IconButton onClick={() => openEditUserDialog(user)} color="primary">
                        <EditIcon />
                      </IconButton>
                      <IconButton onClick={() => deleteUser(user._id)} color="error">
                        <DeleteIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </TabPanel>
        
        {/* Camera Assignments Tab */}
        <TabPanel value={tabValue} index={1}>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button 
              variant="contained" 
              startIcon={<AddIcon />}
              onClick={openAssignmentDialog}
            >
              Assign Camera
            </Button>
          </Box>
          
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>User</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Assigned Cameras</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {cameraAssignments.map((user) => (
                  <TableRow key={user._id}>
                    <TableCell>{user.username}</TableCell>
                    <TableCell>{user.role}</TableCell>
                    <TableCell>
                      {user.cameraAssignments.map((ca) => (
                        <Chip 
                          key={ca.camera._id}
                          label={ca.camera.name}
                          variant="outlined"
                          size="small"
                          sx={{ mr: 0.5, mb: 0.5 }}
                        />
                      ))}
                    </TableCell>
                    <TableCell>
                      {user.cameraAssignments.map((ca) => (
                        <IconButton 
                          key={ca.camera._id}
                          onClick={() => removeAssignment(user._id, ca.camera._id)} 
                          color="error"
                          size="small"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      ))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </TabPanel>
        
        {/* Live Feeds Tab (NEW) */}
        <TabPanel value={tabValue} index={2}>
          <Box sx={{ mb: 3 }}>
            <Typography variant="h6" gutterBottom>
              Live Camera Feeds
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Monitor all active cameras in real-time. You have full administrative access to control PTZ and recording functions.
            </Typography>
          </Box>

          {liveCameras.length === 0 ? (
            <Alert severity="info">No cameras are currently available in the system.</Alert>
          ) : (
            <Grid container spacing={3}>
              {liveCameras.map(camera => (
                <Grid item xs={12} md={6} lg={4} key={camera._id}>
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
                      <IconButton onClick={() => handleToggleFullscreen(camera._id)} size="small">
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
                        onRecordingStart={() => console.log('Recording started on:', camera._id)}
                        onRecordingStop={(data) => console.log('Recording stopped:', data)}
                        isFullscreen={false}
                        onFullscreenToggle={() => handleToggleFullscreen(camera._id)}
                        cameraLocation={camera.location}
                        allowRecording={true}  // Admins can record
                        allowPTZ={true}        // Admins can control PTZ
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
              ))}
            </Grid>
          )}
        </TabPanel>
        
        {/* Alert Configuration Tab */}
        <TabPanel value={tabValue} index={3}>
          <Grid container spacing={4}>
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>Detection Thresholds</Typography>
              <Paper sx={{ p: 3 }}>
                <Box sx={{ mb: 3 }}>
                  <Typography gutterBottom>Violence</Typography>
                  <Slider
                    value={alertConfig.alertThresholds.violence}
                    onChange={(e, val) => handleThresholdChange(e, val, 'violence')}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(val) => `${val * 100}%`}
                    marks={[
                      { value: 0.5, label: '50%' },
                      { value: 0.7, label: '70%' }
                    ]}
                  />
                </Box>
                
                <Box sx={{ mb: 3 }}>
                  <Typography gutterBottom>Unauthorized Access</Typography>
                  <Slider
                    value={alertConfig.alertThresholds.unauthorized_access}
                    onChange={(e, val) => handleThresholdChange(e, val, 'unauthorized_access')}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(val) => `${val * 100}%`}
                    marks={[
                      { value: 0.5, label: '50%' },
                      { value: 0.7, label: '70%' }
                    ]}
                  />
                </Box>
                
                <Box sx={{ mb: 3 }}>
                  <Typography gutterBottom>Suspicious Behavior</Typography>
                  <Slider
                    value={alertConfig.alertThresholds.suspicious_behavior}
                    onChange={(e, val) => handleThresholdChange(e, val, 'suspicious_behavior')}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(val) => `${val * 100}%`}
                    marks={[
                      { value: 0.5, label: '50%' },
                      { value: 0.7, label: '70%' }
                    ]}
                  />
                </Box>
                
                <Box sx={{ mb: 3 }}>
                  <Typography gutterBottom>Loitering</Typography>
                  <Slider
                    value={alertConfig.alertThresholds.loitering}
                    onChange={(e, val) => handleThresholdChange(e, val, 'loitering')}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(val) => `${val * 100}%`}
                    marks={[
                      { value: 0.5, label: '50%' },
                      { value: 0.7, label: '70%' }
                    ]}
                  />
                </Box>
                
                <Box sx={{ mb: 3 }}>
                  <Typography gutterBottom>Distress</Typography>
                  <Slider
                    value={alertConfig.alertThresholds.distress}
                    onChange={(e, val) => handleThresholdChange(e, val, 'distress')}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(val) => `${val * 100}%`}
                    marks={[
                      { value: 0.5, label: '50%' },
                      { value: 0.7, label: '70%' }
                    ]}
                  />
                </Box>
              </Paper>
            </Grid>
            
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>Notification Settings</Typography>
              <Paper sx={{ p: 3 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={alertConfig.notificationSettings.enableEmail}
                      onChange={handleNotificationSettingChange}
                      name="enableEmail"
                    />
                  }
                  label="Enable Email Notifications"
                />
                
                <FormControlLabel
                  control={
                    <Switch
                      checked={alertConfig.notificationSettings.enableSMS}
                      onChange={handleNotificationSettingChange}
                      name="enableSMS"
                    />
                  }
                  label="Enable SMS Notifications"
                />
                
                <FormControlLabel
                  control={
                    <Switch
                      checked={alertConfig.notificationSettings.enablePush}
                      onChange={handleNotificationSettingChange}
                      name="enablePush"
                    />
                  }
                  label="Enable Push Notifications"
                />
                
                <FormControlLabel
                  control={
                    <Switch
                      checked={alertConfig.notificationSettings.adminAlwaysNotified}
                      onChange={handleNotificationSettingChange}
                      name="adminAlwaysNotified"
                    />
                  }
                  label="Always Notify Admins"
                />
                
                <Divider sx={{ my: 2 }} />
                
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle1" gutterBottom>Alert Escalation</Typography>
                  
                  <Box sx={{ mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      Alerts will escalate to admins based on severity and response time.
                    </Typography>
                  </Box>
                  
                  <FormControlLabel
                    control={
                      <Switch
                        checked={alertConfig.escalation?.autoEscalateHighSeverity || false}
                        onChange={handleNotificationSettingChange}
                        name="autoEscalateHighSeverity"
                      />
                    }
                    label="Auto-escalate High Severity Alerts"
                  />
                </Box>
              </Paper>
              
              <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={saveAlertConfig}
                >
                  Save Configuration
                </Button>
              </Box>
            </Grid>
          </Grid>
        </TabPanel>
        
        {/* System Settings Tab */}
        <TabPanel value={tabValue} index={4}>
          <Typography variant="h6">System Settings</Typography>
          <Typography variant="body1" color="text.secondary">
            Advanced configuration settings will be implemented here.
          </Typography>
        </TabPanel>
        
        {/* System Statistics Tab */}
        <TabPanel value={tabValue} index={5}>
          <Typography variant="h5" gutterBottom>System Statistics</Typography>
          
          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid item xs={12} sm={6} md={4}>
              <Paper elevation={2} sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Users</Typography>
                <Typography variant="h3">{systemStats.counts.users}</Typography>
              </Paper>
            </Grid>
            
            <Grid item xs={12} sm={6} md={4}>
              <Paper elevation={2} sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Cameras</Typography>
                <Typography variant="h3">{systemStats.counts.cameras}</Typography>
              </Paper>
            </Grid>
            
            <Grid item xs={12} sm={6} md={4}>
              <Paper elevation={2} sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Anomalies</Typography>
                <Typography variant="h3">{systemStats.counts.anomalies}</Typography>
              </Paper>
            </Grid>
          </Grid>
          
          {/* Anomaly Stats */}
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Anomalies by Type</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Type</TableCell>
                        <TableCell align="right">Count</TableCell>
                        <TableCell align="right">Avg Confidence</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {systemStats.anomalyStats.map((stat) => (
                        <TableRow key={stat._id}>
                          <TableCell>{stat._id}</TableCell>
                          <TableCell align="right">{stat.count}</TableCell>
                          <TableCell align="right">{(stat.avgConfidence * 100).toFixed(1)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Grid>
            
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Camera Status</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Count</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {systemStats.cameraStats.map((stat) => (
                        <TableRow key={stat._id}>
                          <TableCell>
                            <Chip 
                              label={stat._id} 
                              color={stat._id === 'active' ? 'success' : 'error'} 
                              size="small"
                            />
                          </TableCell>
                          <TableCell align="right">{stat.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Grid>
            
            <Grid item xs={12}>
              <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Notification Statistics</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Type</TableCell>
                        <TableCell align="right">Total</TableCell>
                        <TableCell align="right">Sent</TableCell>
                        <TableCell align="right">Failed</TableCell>
                        <TableCell align="right">Delivery Rate</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {systemStats.notificationStats.map((stat) => (
                        <TableRow key={stat._id}>
                          <TableCell>{stat._id}</TableCell>
                          <TableCell align="right">{stat.count}</TableCell>
                          <TableCell align="right">{stat.sentCount}</TableCell>
                          <TableCell align="right">{stat.failedCount}</TableCell>
                          <TableCell align="right">
                            {stat.count > 0 ? ((stat.sentCount / stat.count) * 100).toFixed(1) + '%' : 'N/A'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Messaging Tab (NEW) */}
        <TabPanel value={tabValue} index={6}>
          <Messaging />
        </TabPanel>
      </Paper>
      
      {/* User Dialog */}
      <Dialog open={userDialog} onClose={() => setUserDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editMode ? 'Edit User' : 'Add New User'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                name="username"
                label="Username"
                fullWidth
                value={userForm.username}
                onChange={handleUserFormChange}
                disabled={editMode}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="email"
                label="Email"
                fullWidth
                value={userForm.email}
                onChange={handleUserFormChange}
                disabled={editMode}
              />
            </Grid>
            {!editMode && (
              <Grid item xs={12}>
                <TextField
                  name="password"
                  label="Password"
                  type="password"
                  fullWidth
                  value={userForm.password}
                  onChange={handleUserFormChange}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                name="firstName"
                label="First Name"
                fullWidth
                value={userForm.firstName}
                onChange={handleUserFormChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="lastName"
                label="Last Name"
                fullWidth
                value={userForm.lastName}
                onChange={handleUserFormChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="phone"
                label="Phone"
                fullWidth
                value={userForm.phone}
                onChange={handleUserFormChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  name="role"
                  value={userForm.role}
                  label="Role"
                  onChange={handleUserFormChange}
                >
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="operator">Operator</MenuItem>
                  <MenuItem value="gatekeeper">Gatekeeper</MenuItem>
                  <MenuItem value="reviewer">Reviewer</MenuItem>
                  <MenuItem value="viewer">Viewer</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUserDialog(false)}>Cancel</Button>
          <Button onClick={submitUserForm} variant="contained" color="primary">
            {editMode ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Camera Assignment Dialog */}
      <Dialog open={assignmentDialog} onClose={() => setAssignmentDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Camera to User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>User</InputLabel>
                <Select
                  name="userId"
                  value={assignmentForm.userId}
                  label="User"
                  onChange={handleAssignmentFormChange}
                >
                  {users.map((user) => (
                    <MenuItem key={user._id} value={user._id}>
                      {user.username} ({user.role})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Camera</InputLabel>
                <Select
                  name="cameraId"
                  value={assignmentForm.cameraId}
                  label="Camera"
                  onChange={handleAssignmentFormChange}
                >
                  {cameras.map((camera) => (
                    <MenuItem key={camera._id} value={camera._id}>
                      {camera.name} ({camera.location})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Access Level</InputLabel>
                <Select
                  name="accessLevel"
                  value={assignmentForm.accessLevel}
                  label="Access Level"
                  onChange={handleAssignmentFormChange}
                >
                  <MenuItem value="view">View</MenuItem>
                  <MenuItem value="manage">Manage</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignmentDialog(false)}>Cancel</Button>
          <Button onClick={submitAssignmentForm} variant="contained" color="primary">
            Assign
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminDashboard; 