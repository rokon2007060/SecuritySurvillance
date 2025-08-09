import React, { useState, useEffect } from 'react';
import { 
  Box, 
  TextField, 
  Button, 
  Typography, 
  Paper, 
  CircularProgress,
  Alert
} from '@mui/material';
import { ArrowBack, Refresh } from '@mui/icons-material';
import axios from 'axios';

/**
 * Component for two-factor authentication verification
 * @param {Object} props
 * @param {string} props.token - JWT token from initial authentication
 * @param {Function} props.onVerify - Callback function for successful verification
 * @param {Function} props.onCancel - Callback function for cancellation
 */
const TwoFactorVerify = ({ token, onVerify, onCancel }) => {
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [debug, setDebug] = useState('');
  
  // For debugging purposes - log the token
  useEffect(() => {
    console.log('TwoFactorVerify component mounted with token:', token?.substring(0, 15) + '...');
  }, [token]);

  // Handle OTP code input change
  const handleCodeChange = (e) => {
    // Only allow digits and limit to 6 characters
    const value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setOtpCode(value);
    // Clear any previous errors when user types
    if (error) setError('');
  };

  // Handle verification
  const handleVerify = async () => {
    // Basic validation
    if (!otpCode || otpCode.length < 6) {
      setError('Please enter all 6 digits of the verification code');
      return;
    }

    if (!token) {
      setError('Authentication token is missing. Please try logging in again.');
      return;
    }

    setLoading(true);
    setError('');
    setDebug('');

    try {
      console.log('Sending verification request with code:', otpCode);
      
      // Send verification request
      const response = await axios.post(
        'http://localhost:5000/api/auth/verify-2fa',
        { token, code: otpCode }
      );

      console.log('2FA verification response:', response.data);

      // Store the new token and call the onVerify callback
      if (response.data.token) {
        // Store token in localStorage
        localStorage.setItem('token', response.data.token);
        
        // Call callback with the new token and user data
        onVerify(response.data.token, response.data.user);
        
        // IMPORTANT: Force a page reload to make sure the app recognizes the new auth state
        // This ensures the App component will re-check authentication status with the new token
        console.log('Authentication successful, reloading page to update auth state...');
        setTimeout(() => {
          window.location.href = '/';
        }, 500);
      } else {
        setError('Invalid response from server');
        setDebug('Response did not contain a token: ' + JSON.stringify(response.data));
      }
    } catch (err) {
      console.error('2FA verification error:', err);
      
      // Add more detailed error information
      let errorMsg = err.response?.data?.msg || 'Verification failed. Please try again.';
      setError(errorMsg);
      
      // Debug details
      setDebug(
        `Error: ${err.message}, 
         Status: ${err.response?.status || 'Unknown'}, 
         Response: ${JSON.stringify(err.response?.data || {})}`
      );
      
      // If the error is about expired code, offer to resend
      if (errorMsg.includes('expired')) {
        handleResendCode();
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle resend code
  const handleResendCode = async () => {
    if (!token) {
      setError('Authentication token is missing. Please try logging in again.');
      return;
    }
    
    setResendLoading(true);
    setResendSuccess(false);
    setError('');

    try {
      console.log('Requesting new verification code');
      
      // Request a new verification code
      const response = await axios.post(
        'http://localhost:5000/api/auth/resend-2fa',
        { token }
      );

      console.log('Resend response:', response.data);
      
      setResendSuccess(true);
      setOtpCode(''); // Clear the input field
      
      // Clear success message after 5 seconds
      setTimeout(() => {
        setResendSuccess(false);
      }, 5000);
    } catch (err) {
      console.error('Error resending code:', err);
      setError(
        err.response?.data?.msg || 
        'Failed to send new code. Please try again.'
      );
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 4, maxWidth: 400, width: '100%', mx: 'auto' }}>
      <Box display="flex" flexDirection="column" alignItems="center" gap={2}>
        <Typography variant="h5" component="h1" gutterBottom>
          Two-Factor Authentication
        </Typography>
        
        <Typography variant="body1" align="center" color="text.secondary" paragraph>
          A verification code has been sent to your email address.
          Please enter the 6-digit code to continue.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ width: '100%' }}>
            {error}
          </Alert>
        )}

        {resendSuccess && (
          <Alert severity="success" sx={{ width: '100%' }}>
            New verification code sent successfully! Please check your email.
          </Alert>
        )}

        <TextField
          label="Verification Code"
          // variant="outlined"
          fullWidth
          value={otpCode}
          onChange={handleCodeChange}
          placeholder="Enter 6-digit code"
          inputProps={{ 
            maxLength: 6,
            inputMode: 'numeric',
            pattern: '[0-9]*'
          }}
          disabled={loading}
          autoFocus
        />

        <Box display="flex" justifyContent="space-between" width="100%" mt={2}>
          <Button
            startIcon={<ArrowBack />}
            onClick={onCancel}
            disabled={loading}
          >
            Back
          </Button>
          
          <Button
            variant="contained" 
            color="primary"
            onClick={handleVerify}
            disabled={loading || !otpCode || otpCode.length < 6}
            endIcon={loading && <CircularProgress size={20} color="inherit" />}
          >
            Verify
          </Button>
        </Box>

        <Box display="flex" alignItems="center" mt={2}>
          <Typography variant="body2" color="text.secondary">
            Didn't receive the code?
          </Typography>
          <Button
            startIcon={resendLoading && <CircularProgress size={16} color="inherit" />}
            endIcon={<Refresh />}
            onClick={handleResendCode}
            disabled={resendLoading}
            sx={{ ml: 1 }}
            size="small"
          >
            Resend
          </Button>
        </Box>
        
        {/* Debug information - only visible in development */}
        {process.env.NODE_ENV !== 'production' && debug && (
          <Box mt={2} p={1} bgcolor="#f7fafc" borderRadius={1} width="100%">
            <Typography variant="caption" component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: '10px' }}>
              {debug}
            </Typography>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default TwoFactorVerify; 