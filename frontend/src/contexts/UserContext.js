import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import messagingService from '../services/messagingService';

const UserContext = createContext();

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize messaging service when user changes
  useEffect(() => {
    const token = localStorage.getItem('token');
    
    if (user && token && user.status === 'active') {
      // Connect messaging service when user is authenticated and active
      console.log('🔗 Initializing messaging service for user:', user.username);
      messagingService.connect(token);
    } else {
      // Disconnect messaging service when user logs out or is inactive
      console.log('🔌 Disconnecting messaging service');
      messagingService.disconnect();
    }

    // Cleanup on unmount
    return () => {
      messagingService.disconnect();
    };
  }, [user]);

  useEffect(() => {
    const fetchUser = async () => {
      const token = localStorage.getItem('token');
      
      if (!token) {
        setLoading(false);
        return;
      }
      
      try {
        // Try to get user data from token instead of making API call
        // since the /api/auth/user endpoint doesn't exist yet
        const tokenParts = token.split('.');
        if (tokenParts.length === 3) {
          try {
            const payload = JSON.parse(atob(tokenParts[1]));
            if (payload && payload.user) {
              setUser(payload.user);
              setError(null);
              setLoading(false);
              return;
            }
          } catch (err) {
            console.log('Error parsing token:', err);
          }
        }
        
        // Fallback to API call if token parsing fails
        try {
          const response = await axios.get('http://localhost:5000/api/auth/user', {
            headers: {
              'x-auth-token': token
            }
          });
          
          setUser(response.data);
          setError(null);
        } catch (err) {
          // If endpoint doesn't exist (404), just clear the user and don't show error
          if (err.response && err.response.status === 404) {
            console.log('User endpoint not available, using token data instead');
            localStorage.removeItem('token');
            setUser(null);
          } else {
            console.error('Error fetching user data:', err);
            setError('Failed to authenticate user');
            // Clear invalid token
            if (err.response && (err.response.status === 401 || err.response.status === 403)) {
              localStorage.removeItem('token');
            }
          }
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const login = async (credentials) => {
    try {
      setLoading(true);
      const response = await axios.post('http://localhost:5000/api/auth/login', credentials);
      const { token, user } = response.data;
      
      localStorage.setItem('token', token);
      setUser(user);
      setError(null);
      
      // Initialize messaging service after successful login
      console.log('✅ Login successful, initializing messaging...');
      
      return { success: true };
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.message || 'Login failed');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Login failed'
      };
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    console.log('🚪 User logging out, disconnecting services...');
    
    // Disconnect messaging service before clearing user data
    messagingService.disconnect();
    
    localStorage.removeItem('token');
    setUser(null);
    setError(null);
  };

  const register = async (userData) => {
    try {
      setLoading(true);
      const response = await axios.post('http://localhost:5000/api/auth/register', userData);
      return { success: true, data: response.data };
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.response?.data?.message || 'Registration failed');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Registration failed'
      };
    } finally {
      setLoading(false);
    }
  };

  const updateUser = async (userData) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.put('http://localhost:5000/api/auth/user', userData, {
        headers: {
          'x-auth-token': token
        }
      });
      
      setUser(response.data);
      return { success: true };
    } catch (err) {
      console.error('Update user error:', err);
      setError(err.response?.data?.message || 'Failed to update user information');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Failed to update user information'
      };
    } finally {
      setLoading(false);
    }
  };

  // Role checking helper functions
  const isAdmin = () => {
    return user && user.role === 'admin';
  };

  const isSecurityOfficer = () => {
    return user && user.role === 'security_officer';
  };

  const isGatekeeper = () => {
    return user && user.role === 'gatekeeper';
  };

  const isOperator = () => {
    return user && user.role === 'operator';
  };

  const isViewer = () => {
    return user && user.role === 'viewer';
  };

  // Messaging helper functions
  const getMessagingPermissions = () => {
    if (!user) return null;
    
    const permissions = {
      admin: {
        canSendTo: ['admin', 'security_officer', 'gatekeeper', 'operator', 'viewer'],
        canBroadcast: true,
        canSendEmergency: true,
        canSendCommands: true
      },
      security_officer: {
        canSendTo: ['admin', 'security_officer', 'operator'],
        canBroadcast: true,
        canSendEmergency: true,
        canSendCommands: true
      },
      gatekeeper: {
        canSendTo: ['admin', 'security_officer', 'gatekeeper'],
        canBroadcast: false,
        canSendEmergency: true,
        canSendCommands: false
      },
      operator: {
        canSendTo: ['admin', 'security_officer', 'operator'],
        canBroadcast: false,
        canSendEmergency: false,
        canSendCommands: false
      },
      viewer: {
        canSendTo: [],
        canBroadcast: false,
        canSendEmergency: false,
        canSendCommands: false
      }
    };
    
    return permissions[user.role] || permissions.viewer;
  };

  const value = {
    user,
    loading,
    error,
    login,
    logout,
    register,
    updateUser,
    isAdmin,
    isSecurityOfficer,
    isGatekeeper,
    isOperator,
    isViewer,
    getMessagingPermissions,
    // Expose messaging service for direct access if needed
    messagingService
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

export { UserContext };
export default UserContext; 