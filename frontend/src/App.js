import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Cameras from './pages/Cameras';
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

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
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
      <Route path="/cameras" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Cameras />
            </Layout>
          }
          requiredRoles={['admin', 'security_officer', 'operator']}
        />
      } />
      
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
