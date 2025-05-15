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
  CircularProgress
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
      
      // Check if 2FA is required
      if (response.data.requires2FA) {
        // Store the temporary token and show 2FA form
        setTemporaryToken(response.data.token);
        setUserData(response.data.user);
        setShowTwoFactorForm(true);
      } else {
        // Normal login flow - store token and redirect
        localStorage.setItem('token', response.data.token);
        navigate('/');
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
  
  // Handle email verification alert dismissal
  const handleEmailVerificationDismiss = () => {
    setNeedsEmailVerification(false);
  };

  // If showing 2FA form, render the TwoFactorVerify component
  if (showTwoFactorForm) {
    return (
      <Container maxWidth="sm" sx={{ mt: 8 }}>
        <TwoFactorVerify 
          token={temporaryToken} 
          onVerify={handleTwoFactorSuccess} 
          onCancel={handleTwoFactorCancel} 
        />
      </Container>
    );
  }

  // Otherwise, render normal login form
  return (
    <Container maxWidth="sm" sx={{ mt: 8 }}>
      <Paper elevation={3} sx={{ p: 4 }}>
        <Typography variant="h4" component="h1" align="center" gutterBottom>
          Security Surveillance Login
        </Typography>
        
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}
        
        {needsEmailVerification && (
          <EmailVerificationAlert 
            email={verificationEmail}
            onClose={handleEmailVerificationDismiss}
          />
        )}
        
        {isFirstTimeSetup && (
          <Alert severity="info" sx={{ mb: 3 }}>
            System setup required. Please <Link to="/register">register an admin account</Link> to continue.
          </Alert>
        )}
        
        <form onSubmit={handleSubmit}>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            required
            margin="normal"
          />
          
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            required
            margin="normal"
          />
          
          <Box sx={{ mt: 3 }}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              size="large"
              disabled={loading || isFirstTimeSetup}
            >
              {loading ? <CircularProgress size={24} /> : 'Login'}
            </Button>
          </Box>
        </form>
        
        <Box sx={{ mt: 2, textAlign: 'center' }}>
          <Typography variant="body2">
            Don't have an account? <Link to="/register">Register as Admin</Link>
          </Typography>
        </Box>
      </Paper>
    </Container>
  );
};

export default Login; 