import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  TextField,
  Switch,
  FormControlLabel,
  Divider,
  Snackbar,
  Alert,
  Container
} from '@mui/material';
import TwoFactorSetup from '../components/TwoFactorSetup';
import axios from 'axios';

const Settings = () => {
  const [settings, setSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    anomalyThreshold: 0.7,
    emailAddress: '',
    phoneNumber: '',
    notificationInterval: 5
  });
  const [user, setUser] = useState(null);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
    fetchSettings();
  }, []);

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await axios.get('http://localhost:5000/api/auth/me', {
        headers: {
          'x-auth-token': token
        }
      });

      setUser(response.data);
      
      // Check if 2FA is enabled
      setTwoFactorEnabled(response.data.preferences?.twoFactorEnabled || false);
    } catch (error) {
      console.error('Error fetching user data:', error);
      setSnackbar({
        open: true,
        message: 'Failed to fetch user data',
        severity: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await axios.get('http://localhost:5000/api/settings', {
        headers: {
          'x-auth-token': token
        }
      });
      
      if (response.data) {
        setSettings(response.data);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
      setSnackbar({
        open: true,
        message: 'Failed to fetch settings',
        severity: 'error'
      });
    }
  };

  const handleChange = (e) => {
    const { name, value, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: e.target.type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await axios.put(
        'http://localhost:5000/api/settings',
        settings,
        {
        headers: {
            'x-auth-token': token,
            'Content-Type': 'application/json'
          }
        }
      );

      setSnackbar({
        open: true,
        message: 'Settings updated successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error updating settings:', error);
      setSnackbar({
        open: true,
        message: 'Failed to update settings',
        severity: 'error'
      });
    }
  };

  const handleTwoFactorStatusChange = (enabled) => {
    setTwoFactorEnabled(enabled);
  };

  return (
    <Container maxWidth="md">
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
          Account Settings
      </Typography>

        {/* Two-Factor Authentication Setup */}
        <TwoFactorSetup 
          isEnabled={twoFactorEnabled} 
          onStatusChange={handleTwoFactorStatusChange}
          user={user}
        />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Notification Preferences
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={settings.emailNotifications}
                onChange={handleChange}
                name="emailNotifications"
              />
            }
            label="Email Notifications"
          />
          <FormControlLabel
            control={
              <Switch
                checked={settings.smsNotifications}
                onChange={handleChange}
                name="smsNotifications"
              />
            }
            label="SMS Notifications"
          />
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Contact Information
          </Typography>
          <TextField
            fullWidth
            label="Email Address"
            name="emailAddress"
            value={settings.emailAddress}
            onChange={handleChange}
            margin="normal"
          />
          <TextField
            fullWidth
            label="Phone Number"
            name="phoneNumber"
            value={settings.phoneNumber}
            onChange={handleChange}
            margin="normal"
          />
        </CardContent>
      </Card>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Detection Settings
          </Typography>
          <TextField
            fullWidth
            label="Anomaly Threshold"
            name="anomalyThreshold"
            type="number"
            value={settings.anomalyThreshold}
            onChange={handleChange}
            margin="normal"
            inputProps={{ min: 0, max: 1, step: 0.1 }}
          />
          <TextField
            fullWidth
            label="Notification Interval (minutes)"
            name="notificationInterval"
            type="number"
            value={settings.notificationInterval}
            onChange={handleChange}
            margin="normal"
            inputProps={{ min: 1 }}
          />
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="contained"
          color="primary"
          onClick={handleSubmit}
        >
          Save Changes
        </Button>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
    </Container>
  );
};

export default Settings; 