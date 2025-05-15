import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
  Paper,
  Button,
  Alert,
  CircularProgress,
  Divider
} from '@mui/material';
import { Shield, NoEncryption } from '@mui/icons-material';
import axios from 'axios';

/**
 * Component for setting up or disabling two-factor authentication
 * @param {Object} props
 * @param {boolean} props.isEnabled - Whether 2FA is currently enabled
 * @param {Function} props.onStatusChange - Callback when 2FA status changes
 * @param {Object} props.user - User data
 */
const TwoFactorSetup = ({ isEnabled = false, onStatusChange, user }) => {
  const [enabled, setEnabled] = useState(isEnabled);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Update enabled state when prop changes
  useEffect(() => {
    setEnabled(isEnabled);
  }, [isEnabled]);

  // Handle toggle 2FA
  const handleToggle2FA = async (event) => {
    const newValue = event.target.checked;
    
    // If the user is an admin and trying to disable 2FA, show error
    if (user?.role === 'admin' && !newValue) {
      setError('Two-factor authentication cannot be disabled for admin accounts');
      return;
    }
    
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication required');
        return;
      }

      const response = await axios.post(
        'http://localhost:5000/api/auth/update-2fa',
        { enable: newValue },
        {
          headers: {
            'x-auth-token': token
          }
        }
      );

      // Update state
      setEnabled(newValue);
      setSuccess(response.data.msg || `Two-factor authentication ${newValue ? 'enabled' : 'disabled'} successfully`);
      
      // Call the callback
      if (onStatusChange) {
        onStatusChange(newValue);
      }
      
      // Clear success message after 5 seconds
      setTimeout(() => {
        setSuccess('');
      }, 5000);
    } catch (err) {
      console.error('Error updating 2FA settings:', err);
      setError(
        err.response?.data?.msg || 
        'Failed to update two-factor authentication settings'
      );
      
      // Revert to previous state
      setEnabled(isEnabled);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 3, mb: 3 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="h6" gutterBottom>
          Two-Factor Authentication
        </Typography>
        
        <Typography variant="body2" color="text.secondary" paragraph>
          Two-factor authentication adds an extra layer of security to your account.
          When enabled, you'll need to enter a verification code sent to your email
          in addition to your password when logging in.
        </Typography>
        
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}
        
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {enabled ? (
              <Shield color="primary" sx={{ mr: 2 }} />
            ) : (
              <NoEncryption color="action" sx={{ mr: 2 }} />
            )}
            
            <Box>
              <Typography variant="subtitle1">
                {enabled ? 'Enabled' : 'Disabled'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {enabled 
                  ? 'Your account is protected with two-factor authentication' 
                  : 'Enable two-factor authentication to increase your account security'}
              </Typography>
            </Box>
          </Box>
          
          <FormControlLabel
            control={
              <Switch
                checked={enabled}
                onChange={handleToggle2FA}
                disabled={loading || (user?.role === 'admin' && enabled)}
                color="primary"
              />
            }
            label=""
            labelPlacement="start"
          />
        </Box>
        
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}
        
        {user?.role === 'admin' && enabled && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Two-factor authentication is mandatory for admin accounts and cannot be disabled.
          </Alert>
        )}
        
        <Divider sx={{ my: 2 }} />
        
        <Typography variant="body2" color="text.secondary">
          Note: When 2FA is enabled, you'll receive a verification code via email each time you log in.
          Make sure your email address is up-to-date in your profile settings.
        </Typography>
      </Box>
    </Paper>
  );
};

export default TwoFactorSetup; 