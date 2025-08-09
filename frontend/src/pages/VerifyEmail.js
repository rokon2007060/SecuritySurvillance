import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Button
} from '@mui/material';
import { CheckCircle, Error, Email } from '@mui/icons-material';
import axios from 'axios';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const [verificationStatus, setVerificationStatus] = useState('verifying'); // 'verifying', 'success', 'error'
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  
  // Get token and email from URL parameters
  const token = searchParams.get('token');
  const email = searchParams.get('email');
  
  useEffect(() => {
    const verifyEmail = async () => {
      if (!token || !email) {
        setVerificationStatus('error');
        setMessage('Invalid verification link. Please check your email for the correct link.');
        setLoading(false);
        return;
      }
      
      try {
        const response = await axios.get(`http://localhost:5000/api/auth/verify-email?token=${token}&email=${encodeURIComponent(email)}`);
        
        setVerificationStatus('success');
        setMessage(response.data.msg || 'Email verified successfully!');
      } catch (error) {
        console.error('Verification error:', error);
        setVerificationStatus('error');
        setMessage(error.response?.data?.msg || 'Failed to verify email. The link may have expired.');
      } finally {
        setLoading(false);
      }
    };
    
    verifyEmail();
  }, [token, email]);
  
  const handleResendVerification = async () => {
    if (!email) return;
    
    setLoading(true);
    
    try {
      const response = await axios.post('http://localhost:5000/api/auth/resend-verification', { email });
      setMessage(response.data.msg || 'Verification email sent successfully!');
    } catch (error) {
      console.error('Error resending verification:', error);
      setMessage(error.response?.data?.msg || 'Failed to resend verification email.');
    } finally {
      setLoading(false);
    }
  };
  
  const renderContent = () => {
    if (loading) {
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', p: 4 }}>
          <CircularProgress size={60} sx={{ mb: 3 }} />
          <Typography variant="h6">Verifying your email...</Typography>
        </Box>
      );
    }
    
    if (verificationStatus === 'success') {
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', p: 4 }}>
          <CheckCircle color="success" sx={{ fontSize: 80, mb: 3 }} />
          <Typography variant="h5" gutterBottom>Email Verified!</Typography>
          <Typography variant="body1" align="center" paragraph>
            {message}
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => navigate('/login')}
            sx={{ mt: 2 }}
          >
            Proceed to Login
          </Button>
        </Box>
      );
    }
    
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', p: 4 }}>
        <Error color="error" sx={{ fontSize: 80, mb: 3 }} />
        <Typography variant="h5" gutterBottom>Verification Failed</Typography>
        <Typography variant="body1" align="center" paragraph>
          {message}
        </Typography>
        {email && (
          <Button
            // variant="outlined"
            color="primary"
            startIcon={<Email />}
            onClick={handleResendVerification}
            disabled={loading}
            sx={{ mt: 2 }}
          >
            Resend Verification Email
          </Button>
        )}
        <Button
          variant="text"
          component={Link}
          to="/login"
          sx={{ mt: 2 }}
        >
          Back to Login
        </Button>
      </Box>
    );
  };
  
  return (
    <Container maxWidth="sm" sx={{ mt: 8, mb: 4 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h4" component="h1" align="center" gutterBottom>
          Email Verification
        </Typography>
        
        {renderContent()}
      </Paper>
    </Container>
  );
};

export default VerifyEmail; 