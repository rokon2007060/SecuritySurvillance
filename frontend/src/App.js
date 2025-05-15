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
import AnomalyReview from './pages/AnomalyReview';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import axios from 'axios';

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

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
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
  
  // Function to validate token
  const validateToken = async (token) => {
    if (!token) {
      console.log('No token provided for validation');
      return false;
    }
    
    try {
      console.log('Validating token...');
      
      // Use the /me endpoint to check if token is valid
      const response = await axios.get('http://localhost:5000/api/auth/me', {
        headers: {
          'x-auth-token': token
        }
      });
      
      console.log('Token validation successful:', response.data);
      return true;
    } catch (error) {
      console.error('Token validation error:', error.message);
      
      if (error.response) {
        console.error('Error response:', error.response.status, error.response.data);
      }
      
      // Only clear token on auth errors (401, 403), not on network errors
      if (error.response && (error.response.status === 401 || error.response.status === 403)) {
        console.log('Clearing invalid token');
        localStorage.removeItem('token');
      }
      
      return false;
    }
  };
  
  useEffect(() => {
    const initApp = async () => {
      setIsLoading(true);
      
      // FIXED: Removed the debug line that was clearing the token
      // localStorage.removeItem('token');
      
      try {
        // Check if token exists in localStorage
        const token = localStorage.getItem('token');
        console.log('Token found in localStorage:', !!token);
        
        if (token) {
          // Validate the token
          const isValid = await validateToken(token);
          console.log('Token validation result:', isValid);
          setIsAuthenticated(isValid);
          
          if (!isValid) {
            // If token is invalid, clear it and redirect to login
            localStorage.removeItem('token');
          }
        } else {
          setIsAuthenticated(false);
        }
        
        // Check if this is first-time setup
        await checkSetupStatus();
      } catch (error) {
        console.error('Error during app initialization:', error);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };
    
    initApp();
  }, []);
  
  if (isLoading) {
    // You could add a loading spinner here if needed
    return null;
  }
  
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={
            isAuthenticated ? <Navigate to="/" replace /> : <Login />
          } />
          
          <Route path="/register" element={
            isAuthenticated ? 
              <Navigate to="/" replace /> : 
              <Register />
          } />
          
          <Route path="/verify-email" element={<VerifyEmail />} />
          
          {/* If first time setup, redirect to register */}
          {isFirstTimeSetup && !isAuthenticated && (
            <Route path="*" element={<Navigate to="/register" replace />} />
          )}
          
          {/* Protected routes */}
          <Route path="/" element={
            isAuthenticated ? (
              <Layout>
                <Dashboard />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/cameras" element={
            isAuthenticated ? (
              <Layout>
                <Cameras />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/anomalies" element={
            isAuthenticated ? (
              <Layout>
                <Anomalies />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/admin" element={
            isAuthenticated ? (
              <Layout>
                <AdminDashboard />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/settings" element={
            isAuthenticated ? (
              <Layout>
                <Settings />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/review" element={
            isAuthenticated ? (
              <Layout>
                <AnomalyReview />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          <Route path="/review/:id" element={
            isAuthenticated ? (
              <Layout>
                <AnomalyReview />
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } />
          
          {/* Catch all route - redirect to login */}
          <Route path="*" element={
            <Navigate to="/login" replace />
          } />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;
