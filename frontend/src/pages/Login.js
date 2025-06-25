import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import axios from 'axios';
import TwoFactorVerify from '../components/TwoFactorVerify';
import EmailVerificationAlert from '../components/EmailVerificationAlert';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  
  // Add 2FA related states
  const [showTwoFactorForm, setShowTwoFactorForm] = useState(false);
  const [temporaryToken, setTemporaryToken] = useState('');
  const [userData, setUserData] = useState(null);
  
  // Add email verification related states
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  
  // Add password change dialog related states
  const [showPasswordChangeDialog, setShowPasswordChangeDialog] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordChangeError, setPasswordChangeError] = useState(null);
  
  const navigate = useNavigate();

  // Check if this is first-time setup when component mounts
  useEffect(() => {
    const checkSetupStatus = async () => {
      try {
        const response = await axios.get('http://localhost:5000/api/auth/setup-check');
        setIsFirstTimeSetup(response.data.isFirstTimeSetup);
        
        // If it's first-time setup, redirect to register page
        if (response.data.isFirstTimeSetup) {
          navigate('/register');
        }
      } catch (error) {
        console.error('Error checking setup status:', error);
      }
    };
    
    checkSetupStatus();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      setError(null);
      setNeedsEmailVerification(false);
      
      // Call the login API
      const response = await axios.post('http://localhost:5000/api/auth/login', {
        email,
        password
      });
      
      // Check if user needs to change password
      if (response.data.requirePasswordChange) {
        // Store temporary token and show password change dialog
        setTemporaryToken(response.data.token);
        setUserData(response.data.user);
        setShowPasswordChangeDialog(true);
      }
      // Check if 2FA is required
      else if (response.data.requires2FA) {
        // Store the temporary token and show 2FA form
        setTemporaryToken(response.data.token);
        setUserData(response.data.user);
        setShowTwoFactorForm(true);
      } else {
        // Normal login flow - store token and redirect
        localStorage.setItem('token', response.data.token);
        
        // Force a page reload to ensure proper authentication state
        console.log('Login successful, navigating to dashboard');
        
        // Use window.location instead of navigate for a full page refresh
        window.location.href = '/';
      }
    } catch (error) {
      console.error('Login error:', error);
      
      // Check if this is an email verification error
      if (error.response?.status === 403 && error.response?.data?.emailVerificationRequired) {
        setNeedsEmailVerification(true);
        setVerificationEmail(error.response.data.email || email);
        setError(null); // Clear general error
      } else {
        setError(error.response?.data?.msg || 'Login failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };
  
  // Handle successful 2FA verification
  const handleTwoFactorSuccess = (token, user) => {
    console.log('2FA verification successful, navigating to dashboard');
    
    // Store the token and user data in localStorage
    localStorage.setItem('token', token);
    
    // Since we're forcing a page reload in TwoFactorVerify.js, 
    // this function might not complete, but adding it for redundancy
    setTimeout(() => {
      navigate('/');
    }, 100);
  };
  
  // Handle 2FA verification cancellation
  const handleTwoFactorCancel = () => {
    setShowTwoFactorForm(false);
    setTemporaryToken('');
    setUserData(null);
  };
  
  // Handle password change
  const handlePasswordChange = async () => {
    // Validate passwords
    if (newPassword !== confirmNewPassword) {
      setPasswordChangeError('Passwords do not match');
      return;
    }
    
    if (newPassword.length < 6) {
      setPasswordChangeError('Password must be at least 6 characters long');
      return;
    }
    
    try {
      setLoading(true);
      setPasswordChangeError(null);
      
      // Call the change password API
      await axios.post(
        'http://localhost:5000/api/auth/change-password', 
        {
          currentPassword: password,
          newPassword
        },
        {
          headers: {
            'x-auth-token': temporaryToken
          }
        }
      );
      
      // Success - store token and redirect
      localStorage.setItem('token', temporaryToken);
      
      // Reset states
      setShowPasswordChangeDialog(false);
      setTemporaryToken('');
      setUserData(null);
      
      // Navigate to dashboard
      navigate('/');
    } catch (error) {
      console.error('Password change error:', error);
      setPasswordChangeError(error.response?.data?.msg || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };
  
  // Handle password change cancellation
  const handlePasswordChangeCancel = () => {
    setShowPasswordChangeDialog(false);
    setTemporaryToken('');
    setUserData(null);
  };

  // If showing 2FA form
  if (showTwoFactorForm) {
    return (
      <TwoFactorVerify 
        token={temporaryToken} 
        onVerify={handleTwoFactorSuccess} 
        onCancel={handleTwoFactorCancel} 
      />
    );
  }

  return (
    <Container maxWidth="sm" sx={{ mt: 8 }}>
      {needsEmailVerification && (
        <EmailVerificationAlert 
          email={verificationEmail} 
          onClose={() => setNeedsEmailVerification(false)} 
        />
      )}
      
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h4" align="center" gutterBottom>
          Login
        </Typography>
        
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        
        <form onSubmit={handleSubmit}>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            margin="normal"
            required
            autoFocus
          />
          
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            margin="normal"
            required
          />
          
          <Box sx={{ mt: 3 }}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              size="large"
              disabled={loading}
            >
              {loading ? <CircularProgress size={24} /> : 'Login'}
            </Button>
          </Box>
        </form>
      </Paper>
      
      {/* Password Change Dialog */}
      <Dialog 
        open={showPasswordChangeDialog} 
        onClose={handlePasswordChangeCancel}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Change Password</DialogTitle>
        <DialogContent>
          <Typography variant="body2" paragraph>
            You need to change your password before continuing.
          </Typography>
          
          {passwordChangeError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {passwordChangeError}
            </Alert>
          )}
          
          <TextField
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            fullWidth
            margin="normal"
            required
            autoFocus
          />
          
          <TextField
            label="Confirm New Password"
            type="password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            fullWidth
            margin="normal"
            required
          />
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={handlePasswordChangeCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button 
            onClick={handlePasswordChange}
            variant="contained"
            color="primary"
            disabled={loading || !newPassword || !confirmNewPassword}
          >
            {loading ? <CircularProgress size={24} /> : 'Change Password'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Login; 