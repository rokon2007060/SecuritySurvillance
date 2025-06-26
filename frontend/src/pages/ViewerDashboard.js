import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Alert,
  CircularProgress,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  Settings as SettingsIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../contexts/UserContext';
import RoleCameraViewer from '../components/RoleCameraViewer';

const ViewerDashboard = () => {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [passwordChangeDialog, setPasswordChangeDialog] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordChangeError, setPasswordChangeError] = useState(null);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false);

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

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" gutterBottom display="flex" alignItems="center">
            <VisibilityIcon sx={{ mr: 1 }} />
            Viewer Dashboard
          </Typography>
          
          <Typography variant="subtitle1" color="textSecondary" gutterBottom>
            Welcome, {user?.firstName || user?.username || 'Viewer'}! You have view-only access to assigned cameras.
          </Typography>
        </Box>
        
        <Button
          variant="outlined"
          startIcon={<SettingsIcon />}
          onClick={handleOpenPasswordChange}
        >
          Change Password
        </Button>
      </Box>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Camera System */}
      <RoleCameraViewer />

      {/* Password Change Dialog */}
      <Dialog open={passwordChangeDialog} onClose={() => setPasswordChangeDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Change Password</DialogTitle>
        <DialogContent>
          {passwordChangeSuccess ? (
            <Alert severity="success" sx={{ mt: 2 }}>
              Password changed successfully! This dialog will close automatically.
            </Alert>
          ) : (
            <Box sx={{ mt: 2 }}>
              {passwordChangeError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {passwordChangeError}
                </Alert>
              )}
              
              <TextField
                margin="dense"
                name="currentPassword"
                label="Current Password"
                type="password"
                fullWidth
                variant="outlined"
                value={passwordForm.currentPassword}
                onChange={handlePasswordFormChange}
                sx={{ mb: 2 }}
              />
              
              <TextField
                margin="dense"
                name="newPassword"
                label="New Password"
                type="password"
                fullWidth
                variant="outlined"
                value={passwordForm.newPassword}
                onChange={handlePasswordFormChange}
                sx={{ mb: 2 }}
              />
              
              <TextField
                margin="dense"
                name="confirmPassword"
                label="Confirm New Password"
                type="password"
                fullWidth
                variant="outlined"
                value={passwordForm.confirmPassword}
                onChange={handlePasswordFormChange}
              />
            </Box>
          )}
        </DialogContent>
        
        {!passwordChangeSuccess && (
          <DialogActions>
            <Button onClick={() => setPasswordChangeDialog(false)}>Cancel</Button>
            <Button 
              onClick={handlePasswordChangeSubmit} 
              variant="contained"
              disabled={loading}
            >
              {loading ? <CircularProgress size={20} /> : 'Change Password'}
            </Button>
          </DialogActions>
        )}
      </Dialog>
    </Container>
  );
};

export default ViewerDashboard; 