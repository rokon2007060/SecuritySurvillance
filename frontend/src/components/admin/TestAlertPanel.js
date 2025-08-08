import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Snackbar,
  Grid,
  Chip,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  Warning as WarningIcon,
  Security as SecurityIcon,
  CameraAlt as CameraIcon,
  Person as PersonIcon,
  Send as SendIcon,
  History as HistoryIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import axios from 'axios';

const TestAlertPanel = () => {
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({ open: false, message: '', severity: 'info' });
  const [cameras, setCameras] = useState([]);
  const [users, setUsers] = useState([]);
  const [testHistory, setTestHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  // Test alert form state
  const [testAlert, setTestAlert] = useState({
    alert_type: 'violence',
    severity: 'high',
    confidence: 0.85,
    test_message: 'This is a test alert for system verification',
    target_users: 'all',
    camera_id: ''
  });

  useEffect(() => {
    fetchCameras();
    fetchUsers();
    fetchTestHistory();
  }, []);

  const fetchCameras = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/camera-management', {
        headers: { 'x-auth-token': token }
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
      setCameras(Array.isArray(camerasData) ? camerasData : []);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      setCameras([]);
    }
  };

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/user-management', {
        headers: { 'x-auth-token': token }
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
        console.warn('Unexpected user API response structure:', response.data);
      }
      
      // Ensure users is always an array
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (error) {
      console.error('Error fetching users:', error);
      setUsers([]);
    }
  };

  const fetchTestHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/alerts/test-alerts', {
        headers: { 'x-auth-token': token }
      });
      setTestHistory(response.data.testAlerts || []);
    } catch (error) {
      console.error('Error fetching test history:', error);
    }
  };

  const handleInputChange = (field, value) => {
    setTestAlert(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const sendTestAlert = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('http://localhost:5000/api/alerts/test-alert', testAlert, {
        headers: { 'x-auth-token': token }
      });

      setNotification({
        open: true,
        message: `Test alert sent successfully! ${response.data.notifications_sent} notifications delivered.`,
        severity: 'success'
      });

      // Refresh test history
      fetchTestHistory();

    } catch (error) {
      console.error('Error sending test alert:', error);
      setNotification({
        open: true,
        message: `Failed to send test alert: ${error.response?.data?.error || error.message}`,
        severity: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const sendCameraTestAlert = async (cameraId) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`http://localhost:5000/api/alerts/test-alert/camera/${cameraId}`, {
        alert_type: 'violence',
        severity: 'high',
        confidence: 0.85,
        test_message: `Camera-specific test alert for camera ${cameraId}`
      }, {
        headers: { 'x-auth-token': token }
      });

      setNotification({
        open: true,
        message: `Camera test alert sent! ${response.data.notifications_sent} notifications delivered.`,
        severity: 'success'
      });

      fetchTestHistory();

    } catch (error) {
      console.error('Error sending camera test alert:', error);
      setNotification({
        open: true,
        message: `Failed to send camera test alert: ${error.response?.data?.error || error.message}`,
        severity: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const sendRoleTestAlert = async (role) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`http://localhost:5000/api/alerts/test-alert/role/${role}`, {
        alert_type: 'violence',
        severity: 'high',
        confidence: 0.85,
        test_message: `Role-specific test alert for ${role} users`
      }, {
        headers: { 'x-auth-token': token }
      });

      setNotification({
        open: true,
        message: `Role test alert sent! ${response.data.notifications_sent} ${role} users notified.`,
        severity: 'success'
      });

      fetchTestHistory();

    } catch (error) {
      console.error('Error sending role test alert:', error);
      setNotification({
        open: true,
        message: `Failed to send role test alert: ${error.response?.data?.error || error.message}`,
        severity: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'error';
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'default';
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <SecurityIcon sx={{ mr: 2, color: 'warning.main' }} />
        Test Alert System
      </Typography>

      <Grid container spacing={3}>
        {/* Main Test Alert Form */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <WarningIcon sx={{ mr: 1, color: 'warning.main' }} />
                Send Test Alert
              </Typography>
              
              <Box sx={{ mt: 2 }}>
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Alert Type</InputLabel>
                  <Select
                    value={testAlert.alert_type}
                    onChange={(e) => handleInputChange('alert_type', e.target.value)}
                    label="Alert Type"
                  >
                    <MenuItem value="violence">Violence</MenuItem>
                    <MenuItem value="unauthorized_access">Unauthorized Access</MenuItem>
                    <MenuItem value="suspicious_behavior">Suspicious Behavior</MenuItem>
                    <MenuItem value="loitering">Loitering</MenuItem>
                    <MenuItem value="distress">Distress</MenuItem>
                  </Select>
                </FormControl>

                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Severity</InputLabel>
                  <Select
                    value={testAlert.severity}
                    onChange={(e) => handleInputChange('severity', e.target.value)}
                    label="Severity"
                  >
                    <MenuItem value="low">Low</MenuItem>
                    <MenuItem value="medium">Medium</MenuItem>
                    <MenuItem value="high">High</MenuItem>
                    <MenuItem value="critical">Critical</MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  fullWidth
                  label="Confidence (0-1)"
                  type="number"
                  value={testAlert.confidence}
                  onChange={(e) => handleInputChange('confidence', parseFloat(e.target.value))}
                  inputProps={{ min: 0, max: 1, step: 0.01 }}
                  sx={{ mb: 2 }}
                />

                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Target Users</InputLabel>
                  <Select
                    value={testAlert.target_users}
                    onChange={(e) => handleInputChange('target_users', e.target.value)}
                    label="Target Users"
                  >
                    <MenuItem value="all">All Users</MenuItem>
                    <MenuItem value="camera_specific">Camera-Specific</MenuItem>
                    <MenuItem value="role_specific">Role-Specific</MenuItem>
                  </Select>
                </FormControl>

                {testAlert.target_users === 'camera_specific' && (
                  <FormControl fullWidth sx={{ mb: 2 }}>
                    <InputLabel>Camera</InputLabel>
                    <Select
                      value={testAlert.camera_id}
                      onChange={(e) => handleInputChange('camera_id', e.target.value)}
                      label="Camera"
                    >
                      {cameras.map((camera) => (
                        <MenuItem key={camera._id} value={camera._id}>
                          {camera.name} - {camera.location}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}

                <TextField
                  fullWidth
                  label="Test Message"
                  multiline
                  rows={3}
                  value={testAlert.test_message}
                  onChange={(e) => handleInputChange('test_message', e.target.value)}
                  sx={{ mb: 2 }}
                />

                <Button
                  variant="contained"
                  color="warning"
                  startIcon={<SendIcon />}
                  onClick={sendTestAlert}
                  disabled={loading}
                  fullWidth
                >
                  {loading ? 'Sending...' : 'Send Test Alert'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Test Buttons */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <CameraIcon sx={{ mr: 1, color: 'primary.main' }} />
                Quick Tests
              </Typography>

              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Camera-Specific Tests:</Typography>
                <Box sx={{ mb: 2 }}>
                  {cameras.slice(0, 3).map((camera) => (
                    <Button
                      key={camera._id}
                      variant="outlined"
                      size="small"
                      onClick={() => sendCameraTestAlert(camera._id)}
                      disabled={loading}
                      sx={{ mr: 1, mb: 1 }}
                    >
                      {camera.name}
                    </Button>
                  ))}
                </Box>

                <Divider sx={{ my: 2 }} />

                <Typography variant="subtitle2" gutterBottom>Role-Specific Tests:</Typography>
                <Box sx={{ mb: 2 }}>
                  {['admin', 'security_officer', 'operator', 'gatekeeper'].map((role) => (
                    <Button
                      key={role}
                      variant="outlined"
                      size="small"
                      onClick={() => sendRoleTestAlert(role)}
                      disabled={loading}
                      sx={{ mr: 1, mb: 1 }}
                    >
                      {role.replace('_', ' ')}
                    </Button>
                  ))}
                </Box>

                <Divider sx={{ my: 2 }} />

                <Button
                  variant="outlined"
                  startIcon={<HistoryIcon />}
                  onClick={() => setShowHistory(true)}
                  fullWidth
                >
                  View Test History
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Test History Dialog */}
      <Dialog
        open={showHistory}
        onClose={() => setShowHistory(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center' }}>
            <HistoryIcon sx={{ mr: 1 }} />
            Test Alert History
          </Typography>
        </DialogTitle>
        <DialogContent>
          <List>
            {testHistory.map((alert) => (
              <ListItem key={alert._id} divider>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="subtitle1">
                        {alert.type.toUpperCase()} - {alert.severity.toUpperCase()}
                      </Typography>
                      <Chip
                        label={alert.severity}
                        color={getSeverityColor(alert.severity)}
                        size="small"
                      />
                      {alert.isTestAlert && (
                        <Chip label="TEST" color="warning" size="small" />
                      )}
                    </Box>
                  }
                  secondary={
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Camera: {alert.cameraId?.name || 'Unknown'} | 
                        Location: {alert.location?.description || 'Unknown'} |
                        Confidence: {Math.round(alert.confidence * 100)}% |
                        Time: {new Date(alert.timestamp).toLocaleString()}
                      </Typography>
                      {alert.testMessage && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Test Message: {alert.testMessage}
                        </Typography>
                      )}
                    </Box>
                  }
                />
                <ListItemSecondaryAction>
                  <IconButton
                    edge="end"
                    onClick={() => setShowHistory(false)}
                  >
                    <CloseIcon />
                  </IconButton>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHistory(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Notification Snackbar */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={() => setNotification({ ...notification, open: false })}
      >
        <Alert
          onClose={() => setNotification({ ...notification, open: false })}
          severity={notification.severity}
          sx={{ width: '100%' }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default TestAlertPanel; 