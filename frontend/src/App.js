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

// Professional Security System Theme - Light with Dark Layout
const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1E40AF', // Deep professional blue
      light: '#3B82F6',
      dark: '#1E3A8A',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#DC2626', // Professional red
      light: '#EF4444',
      dark: '#B91C1C',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#059669', // Professional green
      light: '#10B981',
      dark: '#047857',
    },
    warning: {
      main: '#D97706', // Professional amber
      light: '#F59E0B',
      dark: '#B45309',
    },
    error: {
      main: '#DC2626', // Professional red
      light: '#EF4444',
      dark: '#B91C1C',
    },
    info: {
      main: '#0891B2', // Professional cyan
      light: '#06B6D4',
      dark: '#0E7490',
    },
    background: {
      default: '#FFFFFF', // White main background
      paper: '#F8FAFC', // Light gray surface
      elevated: '#F1F5F9', // Elevated components
    },
    surface: {
      main: '#F8FAFC',
      light: '#F1F5F9',
      dark: '#E2E8F0',
    },
    text: {
      primary: '#0F172A', // Darker text for better contrast
      secondary: '#334155', // Darker secondary text
      disabled: '#64748B', // Darker disabled text
    },
    divider: '#E2E8F0',
    action: {
      active: '#1E40AF',
      hover: 'rgba(30, 64, 175, 0.08)',
      selected: 'rgba(30, 64, 175, 0.16)',
      disabled: 'rgba(30, 41, 59, 0.3)',
      disabledBackground: 'rgba(30, 41, 59, 0.12)',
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
          scrollbarColor: '#64748B #F1F5F9',
          '&::-webkit-scrollbar, & *::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-thumb, & *::-webkit-scrollbar-thumb': {
            borderRadius: '4px',
            backgroundColor: '#64748B',
            minHeight: '24px',
            border: '2px solid #F1F5F9',
          },
          '&::-webkit-scrollbar-track, & *::-webkit-scrollbar-track': {
            borderRadius: '4px',
            backgroundColor: '#F1F5F9',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.1)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)',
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
            boxShadow: '0 4px 12px rgba(30, 64, 175, 0.3)',
          },
        },
        contained: {
          background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
          color: '#FFFFFF',
          '&:hover': {
            background: 'linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)',
            color: '#FFFFFF',
          },
        },
        outlined: {
          border: '2px solid',
          color: '#1E40AF',
          '&:hover': {
            borderWidth: '2px',
            color: '#1E40AF',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
        },
        elevation1: {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
        },
        elevation2: {
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.1)',
        },
        elevation3: {
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #475569',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)',
          borderRight: '1px solid #475569',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          fontWeight: 600,
          '&.MuiChip-colorPrimary': {
            background: 'linear-gradient(135deg, #1E40AF 0%, #1E3A8A 100%)',
          },
          '&.MuiChip-colorSecondary': {
            background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
          },
          '&.MuiChip-colorSuccess': {
            background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
          },
          '&.MuiChip-colorWarning': {
            background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
          },
          '&.MuiChip-colorError': {
            background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          boxShadow: '0 16px 64px rgba(0, 0, 0, 0.2)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '8px',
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
            borderColor: '#E2E8F0',
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: '4px',
          backgroundColor: '#E2E8F0',
        },
        bar: {
          borderRadius: '4px',
        },
      },
    },
    MuiCircularProgress: {
      styleOverrides: {
        root: {
          color: '#1E40AF',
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
