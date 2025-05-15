import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

const UserContext = createContext();

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        
        if (!token) {
          setUser(null);
          setLoading(false);
          return;
        }
        
        const response = await axios.get('http://localhost:5000/api/auth/me', {
          headers: {
            'x-auth-token': token
          }
        });
        
        setUser(response.data);
        setError(null);
      } catch (err) {
        console.error('Error fetching user data:', err);
        setError('Failed to load user data');
        setUser(null);
        
        // Clear token if it's invalid
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          localStorage.removeItem('token');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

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

  return (
    <UserContext.Provider 
      value={{ 
        user, 
        loading, 
        error, 
        isAdmin, 
        isSecurityOfficer, 
        isGatekeeper,
        isOperator,
        isViewer,
        logout 
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);

export default UserContext; 