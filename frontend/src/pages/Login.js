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
  DialogActions,
  Fade,
  Zoom,
  Slide,
  IconButton,
  InputAdornment,
  Divider,
  Chip
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Security as SecurityIcon,
  Lock as LockIcon,
  Email as EmailIcon,
  Person as PersonIcon,
  Login as LoginIcon,
  ArrowForward as ArrowForwardIcon
} from '@mui/icons-material';
import axios from 'axios';
import TwoFactorVerify from '../components/TwoFactorVerify';
import EmailVerificationAlert from '../components/EmailVerificationAlert';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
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
      setLoading(false);
      
      if (error.response?.data?.msg) {
        setError(error.response.data.msg);
      } else if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else {
        setError('An error occurred during login. Please try again.');
      }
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
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2
      }}
    >
      <Container maxWidth="sm">
        <Fade in={true} timeout={800}>
          <Box>
            {needsEmailVerification && (
              <EmailVerificationAlert 
                email={verificationEmail} 
                onClose={() => setNeedsEmailVerification(false)} 
              />
            )}
            
            <Paper 
              elevation={24} 
              sx={{ 
                p: 4,
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '20px',
                boxShadow: '0 20px 80px rgba(0, 0, 0, 0.1)',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Background Pattern */}
              <Box
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: 'radial-gradient(circle at 20% 80%, rgba(30, 64, 175, 0.05) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(220, 38, 38, 0.05) 0%, transparent 50%)',
                  pointerEvents: 'none'
                }}
              />
              
              {/* Header */}
              <Box sx={{ textAlign: 'center', mb: 4, position: 'relative' }}>
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                    mb: 2,
                    boxShadow: '0 8px 32px rgba(30, 64, 175, 0.3)'
                  }}
                >
                  <SecurityIcon sx={{ fontSize: 40, color: 'white' }} />
                </Box>
                
                <Typography 
                  variant="h3" 
                  component="h1"
                  sx={{
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    mb: 1
                  }}
                >
                  Security System
                </Typography>
        
                <Typography 
                  variant="h6" 
                  color="text.secondary"
                  sx={{ 
                    fontWeight: 500,
                    opacity: 0.8,
                    letterSpacing: '1px'
                  }}
                >
                  ENTERPRISE LOGIN
                </Typography>
              </Box>
              
              {/* Error Alert */}
        {error && (
                <Slide direction="down" in={true} timeout={300}>
                  <Alert 
                    severity="error" 
                    sx={{ 
                      mb: 3,
                      borderRadius: '12px',
                      border: '1px solid rgba(220, 38, 38, 0.3)',
                      '& .MuiAlert-icon': {
                        color: '#DC2626',
                      }
                    }}
                  >
            {error}
          </Alert>
                </Slide>
        )}
        
              {/* Login Form */}
        <form onSubmit={handleSubmit}>
          <TextField
                  label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            margin="normal"
            required
            autoFocus
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <EmailIcon sx={{ color: '#1E40AF' }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '12px',
                      '& fieldset': {
                        borderColor: '#E2E8F0',
                      },
                      '&:hover fieldset': {
                        borderColor: '#1E40AF',
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#1E40AF',
                        borderWidth: '2px',
                      },
                    },
                  }}
          />
          
          <TextField
            label="Password"
                  type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            margin="normal"
            required
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockIcon sx={{ color: '#1E40AF' }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowPassword(!showPassword)}
                          edge="end"
                          sx={{ color: '#64748B' }}
                        >
                          {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: '12px',
                      '& fieldset': {
                        borderColor: '#E2E8F0',
                      },
                      '&:hover fieldset': {
                        borderColor: '#1E40AF',
                      },
                      '&.Mui-focused fieldset': {
                        borderColor: '#1E40AF',
                        borderWidth: '2px',
                      },
                    },
                  }}
                />
                
                <Box sx={{ mt: 4 }}>
                  <Button
                    type="submit"
                    variant="contained"
                    fullWidth
                    size="large"
                    disabled={loading}
                    startIcon={loading ? <CircularProgress size={20} /> : <LoginIcon />}
                    endIcon={!loading && <ArrowForwardIcon />}
                    sx={{
                      background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
                      color: '#FFFFFF',
                      borderRadius: '12px',
                      py: 1.5,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      textTransform: 'none',
                      boxShadow: '0 8px 32px rgba(30, 64, 175, 0.3)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
                        color: '#FFFFFF',
                        transform: 'translateY(-2px)',
                        boxShadow: '0 12px 40px rgba(30, 64, 175, 0.4)',
                      },
                      '&:disabled': {
                        background: '#64748B',
                        color: '#FFFFFF',
                        transform: 'none',
                        boxShadow: 'none',
                      }
                    }}
                  >
                    {loading ? 'Signing In...' : 'Sign In'}
                  </Button>
                </Box>
              </form>
              
              {/* Footer */}
              <Box sx={{ mt: 4, textAlign: 'center' }}>
                <Divider sx={{ borderColor: '#E2E8F0', mb: 2 }} />
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Don't have an account?
                </Typography>
                <Button
                  component={Link}
                  to="/register"
                  variant="outlined"
                  size="small"
                  sx={{
                    borderColor: '#DC2626',
                    color: '#DC2626',
                    '&:hover': {
                      borderColor: '#EF4444',
                      backgroundColor: 'rgba(220, 38, 38, 0.08)',
                    }
                  }}
                >
                  Create Account
                </Button>
              </Box>
            </Paper>
          </Box>
        </Fade>
      </Container>
      
      {/* Enhanced Password Change Dialog */}
      <Dialog 
        open={showPasswordChangeDialog} 
        onClose={handlePasswordChangeCancel}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
          }
        }}
      >
        <DialogTitle sx={{ 
          background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
          color: 'white',
          fontWeight: 600
        }}>
          Change Password
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" paragraph sx={{ color: '#334155', mt: 2 }}>
            You need to change your password before continuing.
          </Typography>
          
          {passwordChangeError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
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
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
              },
            }}
          />
          
          <TextField
            label="Confirm New Password"
            type="password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            fullWidth
            margin="normal"
            required
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
              },
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={handlePasswordChangeCancel}
            disabled={loading}
            sx={{ color: '#64748B' }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handlePasswordChange}
            variant="contained"
            disabled={loading}
            sx={{
              background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
              color: '#FFFFFF',
              '&:hover': {
                background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                color: '#FFFFFF',
              }
            }}
          >
            {loading ? <CircularProgress size={20} /> : 'Change Password'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Login; 