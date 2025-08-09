import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Anomalies from './pages/Anomalies';
import Settings from './pages/Settings';
import AdminDashboard from './pages/AdminDashboard';
import SecurityOfficerDashboard from './pages/SecurityOfficerDashboard';
import GatekeeperDashboard from './pages/GatekeeperDashboard';
import OperatorDashboard from './pages/OperatorDashboard';
import ViewerDashboard from './pages/ViewerDashboard';
import AnomalyReview from './pages/AnomalyReview';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import CameraManagement from './components/admin/CameraManagement';
import MessagingDashboard from './components/messaging/MessagingDashboard';
import { UserProvider, useUser } from './contexts/UserContext';
import axios from 'axios';
import { CircularProgress, Box } from '@mui/material';

// Professional Security System Theme - Enhanced Professional Color Palette
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1a365d', // Deep navy blue - more professional
      light: '#2d5a87',
      dark: '#0f2444',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#e53e3e', // Professional red - slightly warmer
      light: '#fc8181',
      dark: '#c53030',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#38a169', // Professional green - more vibrant
      light: '#68d391',
      dark: '#2f855a',
    },
    warning: {
      main: '#ed8936', // Professional amber - warmer tone
      light: '#f6ad55',
      dark: '#dd6b20',
    },
    error: {
      main: '#e53e3e', // Professional red
      light: '#fc8181',
      dark: '#c53030',
    },
    info: {
      main: '#3182ce', // Professional blue - more vibrant
      light: '#63b3ed',
      dark: '#2c5282',
    },
    background: {
      default: '#f8fafc', // Slightly cooler background for better contrast
      paper: '#ffffff', // Pure white for cards
      elevated: '#f1f5f9', // Cooler elevated background
    },
    surface: {
      main: '#ffffff',
      light: '#f8fafc',
      dark: '#e2e8f0',
    },
    text: {
      primary: '#1a202c', // Darker, more professional text
      secondary: '#4a5568', // Better contrast secondary text
      disabled: '#a0aec0', // Softer disabled text
    },
    divider: '#e2e8f0',
    action: {
      active: '#1a365d',
      hover: 'rgba(26, 54, 93, 0.08)',
      selected: 'rgba(26, 54, 93, 0.16)',
      disabled: 'rgba(26, 32, 44, 0.3)',
      disabledBackground: 'rgba(26, 32, 44, 0.12)',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 700,
      lineHeight: 1.2,
      letterSpacing: '-0.02em',
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 600,
      lineHeight: 1.3,
      letterSpacing: '-0.01em',
    },
    h3: {
      fontSize: '1.75rem',
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h4: {
      fontSize: '1.5rem',
      fontWeight: 600,
      lineHeight: 1.4,
    },
    h5: {
      fontSize: '1.25rem',
      fontWeight: 600,
      lineHeight: 1.5,
    },
    h6: {
      fontSize: '1.125rem',
      fontWeight: 600,
      lineHeight: 1.5,
    },
    subtitle1: {
      fontSize: '1rem',
      fontWeight: 500,
      lineHeight: 1.5,
    },
    subtitle2: {
      fontSize: '0.875rem',
      fontWeight: 500,
      lineHeight: 1.5,
    },
    body1: {
      fontSize: '1rem',
      fontWeight: 400,
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.875rem',
      fontWeight: 400,
      lineHeight: 1.6,
    },
    button: {
      fontSize: '0.875rem',
      fontWeight: 600,
      lineHeight: 1.5,
      textTransform: 'none',
    },
    caption: {
      fontSize: '0.75rem',
      fontWeight: 400,
      lineHeight: 1.5,
    },
    overline: {
      fontSize: '0.75rem',
      fontWeight: 600,
      lineHeight: 1.5,
      textTransform: 'uppercase',
      letterSpacing: '0.1em',
    },
  },
  shape: {
    borderRadius: 12,
  },
  spacing: 8,
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#a0aec0 #f1f5f9',
          '&::-webkit-scrollbar, & *::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
            borderRadius: '4px',
            backgroundColor: '#a0aec0',
            minHeight: '24px',
            border: '2px solid #f1f5f9',
          },
          '&::-webkit-scrollbar-track, & *::-webkit-scrollbar-track': {
            borderRadius: '4px',
            backgroundColor: '#f1f5f9',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          textTransform: 'none',
          fontWeight: 600,
          padding: '10px 24px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            transform: 'translateY(-1px)',
            boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
          },
        },
        contained: {
          background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
          color: '#FFFFFF',
          '&:hover': {
            background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
            color: '#FFFFFF',
          },
        },
        outlined: {
          border: '2px solid',
          color: '#1a365d',
          '&:hover': {
            borderWidth: '2px',
            color: '#1a365d',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          background: '#ffffff',
          border: '1px solid #e2e8f0',
        },
        elevation1: {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        },
        elevation2: {
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
        },
        elevation3: {
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, #1a202c 0%, #2d3748 100%)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #4a5568',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #1a202c 0%, #2d3748 100%)',
          borderRight: '1px solid #4a5568',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          fontWeight: 600,
          '&.MuiChip-colorPrimary': {
            background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
          },
          '&.MuiChip-colorSecondary': {
            background: 'linear-gradient(135deg, #e53e3e 0%, #c53030 100%)',
          },
          '&.MuiChip-colorSuccess': {
            background: 'linear-gradient(135deg, #38a169 0%, #2f855a 100%)',
          },
          '&.MuiChip-colorWarning': {
            background: 'linear-gradient(135deg, #ed8936 0%, #dd6b20 100%)',
          },
          '&.MuiChip-colorError': {
            background: 'linear-gradient(135deg, #e53e3e 0%, #c53030 100%)',
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          boxShadow: '0 16px 64px rgba(0, 0, 0, 0.15)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '8px',
            '& fieldset': {
              borderColor: '#e2e8f0',
            },
            '&:hover fieldset': {
              borderColor: '#1a365d',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#1a365d',
              borderWidth: '2px',
            },
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
        },
      },
    },
    MuiTable: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-root': {
            borderColor: '#e2e8f0',
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: '4px',
          backgroundColor: '#e2e8f0',
        },
        bar: {
          borderRadius: '4px',
        },
      },
    },
    MuiCircularProgress: {
      styleOverrides: {
        root: {
          color: '#1a365d',
        },
      },
    },
  },
});

// Protected route component that checks user role
const ProtectedRoute = ({ element, requiredRoles = null }) => {
  const { user, loading } = useUser();
  
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }
  
  // If no user is logged in, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  // If specific roles are required, check user role
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    // Redirect to appropriate dashboard based on role
    switch (user.role) {
      case 'admin':
        return <Navigate to="/admin-dashboard" replace />;
      case 'security_officer':
        return <Navigate to="/security-dashboard" replace />;
      case 'gatekeeper':
        return <Navigate to="/gatekeeper-dashboard" replace />;
      case 'operator':
        return <Navigate to="/operator-dashboard" replace />;
      case 'viewer':
        return <Navigate to="/viewer-dashboard" replace />;
      default:
        return <Navigate to="/" replace />;
    }
  }
  
  // User has the required role, render the protected element
  return element;
};

function AppRoutes() {
  const { user, loading } = useUser();
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  
  // Function to check if this is first time setup
  const checkSetupStatus = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/auth/setup-check');
      setIsFirstTimeSetup(response.data.isFirstTimeSetup);
    } catch (error) {
      console.error('Error checking setup status:', error);
      // Default to assuming it's not first-time setup
      setIsFirstTimeSetup(false);
    }
  };
  
  useEffect(() => {
    checkSetupStatus();
  }, []);
  
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }
  
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      
      {/* If first time setup, redirect to register */}
      {isFirstTimeSetup && !user && (
        <Route path="*" element={<Navigate to="/register" replace />} />
      )}
      
      {/* Home route - redirects to role-based dashboard */}
      <Route path="/" element={<Dashboard />} />
      
      {/* Protected routes with role-based access control */}
      <Route path="/anomalies" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Anomalies />
            </Layout>
          }
          requiredRoles={['admin', 'security_officer', 'operator']}
        />
      } />
      
      <Route path="/settings" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Settings />
            </Layout>
          }
          requiredRoles={['admin']}
        />
      } />
      
      <Route path="/anomaly/:id" element={
        <ProtectedRoute 
          element={
            <Layout>
              <AnomalyReview />
            </Layout>
          }
          requiredRoles={['admin', 'security_officer', 'operator']}
        />
      } />
      
      {/* Role-specific dashboards */}
      <Route path="/admin-dashboard/*" element={
        <ProtectedRoute 
          element={
            <Layout>
              <AdminDashboard />
            </Layout>
          }
          requiredRoles={['admin']}
        />
      } />
      
      <Route path="/security-dashboard" element={
        <ProtectedRoute 
          element={
            <Layout>
              <SecurityOfficerDashboard />
            </Layout>
          }
          requiredRoles={['security_officer']}
        />
      } />
      
      <Route path="/gatekeeper-dashboard" element={
        <ProtectedRoute 
          element={
            <Layout>
              <GatekeeperDashboard />
            </Layout>
          }
          requiredRoles={['gatekeeper']}
        />
      } />
      
      <Route path="/operator-dashboard" element={
        <ProtectedRoute 
          element={
            <Layout>
              <OperatorDashboard />
            </Layout>
          }
          requiredRoles={['operator']}
        />
      } />
      
      <Route path="/viewer-dashboard" element={
        <ProtectedRoute 
          element={
            <Layout>
              <ViewerDashboard />
            </Layout>
          }
          requiredRoles={['viewer']}
        />
      } />

      <Route path="/messages" element={
        <ProtectedRoute 
          element={
            <Layout>
              <MessagingDashboard />
            </Layout>
          }
          requiredRoles={['admin', 'security_officer', 'operator', 'gatekeeper', 'viewer']}
        />
      } />
      
      {/* Catch-all route - redirect to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <UserProvider>
          <AppRoutes />
        </UserProvider>
      </Router>
    </ThemeProvider>
  );
}

export default App;
