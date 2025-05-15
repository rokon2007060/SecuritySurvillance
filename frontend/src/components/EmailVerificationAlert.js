import React, { useState } from 'react';
import {
  Alert,
  AlertTitle,
  Button,
  Box,
  CircularProgress
} from '@mui/material';
import { Email } from '@mui/icons-material';
import axios from 'axios';

/**
 * Component for displaying email verification alerts and providing resend functionality
 * @param {Object} props
 * @param {string} props.email - The email address that needs verification
 * @param {Function} props.onClose - Callback when the alert is closed/dismissed
 */
const EmailVerificationAlert = ({ email, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [resendStatus, setResendStatus] = useState(null); // null, 'success', 'error'
  const [message, setMessage] = useState('');
  
  const handleResendVerification = async () => {
    if (!email) return;
    
    setLoading(true);
    setResendStatus(null);
    setMessage('');
    
    try {
      const response = await axios.post('http://localhost:5000/api/auth/resend-verification', { email });
      setResendStatus('success');
      setMessage(response.data.msg || 'Verification email sent successfully!');
    } catch (error) {
      console.error('Error resending verification:', error);
      setResendStatus('error');
      setMessage(error.response?.data?.msg || 'Failed to resend verification email.');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Box sx={{ mb: 3 }}>
      <Alert 
        severity="warning" 
        sx={{ mb: 2 }}
        onClose={onClose}
      >
        <AlertTitle>Email Verification Required</AlertTitle>
        Your email address ({email}) needs to be verified before you can log in.
        Please check your email for a verification link or request a new one.
      </Alert>
      
      {resendStatus === 'success' && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}
      
      {resendStatus === 'error' && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}
      
      <Button
        variant="outlined"
        color="primary"
        startIcon={loading ? <CircularProgress size={16} /> : <Email />}
        onClick={handleResendVerification}
        disabled={loading}
        size="small"
        fullWidth
      >
        {loading ? 'Sending...' : 'Resend Verification Email'}
      </Button>
    </Box>
  );
};

export default EmailVerificationAlert; 