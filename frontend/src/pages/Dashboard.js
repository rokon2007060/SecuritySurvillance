import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useUser } from '../contexts/UserContext';

const Dashboard = () => {
  const { user, loading } = useUser();

  // Show loading spinner while user data is being fetched
  if (loading) {
    return (
      <Box 
        display="flex" 
        justifyContent="center" 
        alignItems="center" 
        minHeight="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  // If no user is logged in, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Redirect based on user role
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
      // If role is not recognized, redirect to login
      console.warn(`Unknown user role: ${user.role}`);
      return <Navigate to="/login" replace />;
  }
};

export default Dashboard;