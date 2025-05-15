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
import { UserProvider, useUser } from './context/UserContext';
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
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  // If specific roles are required, check user role
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  
  return element;
};

function AppRoutes() {
  const { user, loading, isAdmin, isSecurityOfficer, isGatekeeper, isOperator, isViewer } = useUser();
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
  
  // Redirect to appropriate dashboard based on role
  const getHomePage = () => {
    if (!user) return <Navigate to="/login" replace />;
    
    if (isAdmin()) {
      return (
        <Layout>
          <AdminDashboard />
        </Layout>
      );
    } else if (isSecurityOfficer()) {
      return (
        <Layout>
          <SecurityOfficerDashboard />
        </Layout>
      );
    } else if (isGatekeeper()) {
      return (
        <Layout>
          <GatekeeperDashboard />
        </Layout>
      );
    } else if (isOperator()) {
      return (
        <Layout>
          <OperatorDashboard />
        </Layout>
      );
    } else if (isViewer()) {
      return (
        <Layout>
          <ViewerDashboard />
        </Layout>
      );
    } else {
      return (
        <Layout>
          <Dashboard />
        </Layout>
      );
    }
  };
  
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
      
      {/* Home route - redirects to role-specific dashboard */}
      <Route path="/" element={getHomePage()} />
      
      {/* Protected routes accessible to all authenticated users */}
      <Route path="/cameras" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Cameras />
            </Layout>
          }
        />
      } />
      
      <Route path="/anomalies" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Anomalies />
            </Layout>
          }
        />
      } />
      
      {/* Role-specific dashboards */}
      <Route path="/admin-dashboard" element={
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
      
      <Route path="/settings" element={
        <ProtectedRoute 
          element={
            <Layout>
              <Settings />
            </Layout>
          }
        />
      } />
      
      <Route path="/review" element={
        <ProtectedRoute 
          element={
            <Layout>
              <AnomalyReview />
            </Layout>
          }
        />
      } />
      
      <Route path="/review/:id" element={
        <ProtectedRoute 
          element={
            <Layout>
              <AnomalyReview />
            </Layout>
          }
        />
      } />
      
      {/* Catch all route - redirect to login */}
      <Route path="*" element={
        <Navigate to="/login" replace />
      } />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <UserProvider>
        <Router>
          <AppRoutes />
        </Router>
      </UserProvider>
    </ThemeProvider>
  );
}

export default App;
