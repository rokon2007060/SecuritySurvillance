import React, { useState } from 'react';
import { 
  Box, 
  AppBar, 
  Toolbar, 
  Typography, 
  Drawer, 
  List, 
  ListItem, 
  ListItemIcon, 
  ListItemText, 
  IconButton, 
  Divider,
  Menu,
  MenuItem,
  Button,
  Avatar
} from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import DashboardIcon from '@mui/icons-material/Dashboard';
import VideocamIcon from '@mui/icons-material/Videocam';
import WarningIcon from '@mui/icons-material/Warning';
import SettingsIcon from '@mui/icons-material/Settings';
import MenuIcon from '@mui/icons-material/Menu';
import SecurityIcon from '@mui/icons-material/Security';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import LocalPoliceIcon from '@mui/icons-material/LocalPolice';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import TimelineIcon from '@mui/icons-material/Timeline';
import AssignmentIcon from '@mui/icons-material/Assignment';
import MessageIcon from '@mui/icons-material/Message';
import { useUser } from '../contexts/UserContext';

const drawerWidth = 240;

function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, isSecurityOfficer, isGatekeeper, isOperator, isViewer, logout } = useUser();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
    handleMenuClose();
  };

  const getCommonMenuItems = () => {
    if (isAdmin()) {
      return [
        { text: 'Cameras', icon: <VideocamIcon />, path: '/cameras' },
        { text: 'Messages', icon: <MessageIcon />, path: '/messages' },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies' },
        { text: 'Settings', icon: <SettingsIcon />, path: '/settings' },
      ];
    } else if (isSecurityOfficer()) {
      return [
        { text: 'Cameras', icon: <VideocamIcon />, path: '/cameras' },
        { text: 'Messages', icon: <MessageIcon />, path: '/messages' },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies' },
      ];
    } else if (isOperator()) {
      return [
        { text: 'Cameras', icon: <VideocamIcon />, path: '/cameras' },
        { text: 'Messages', icon: <MessageIcon />, path: '/messages' },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies' },
      ];
    } else if (isGatekeeper()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages' },
      ];
    } else if (isViewer()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages' },
      ];
    }
    
    // Default fallback
    return [];
  };

  const getRoleSpecificMenuItems = () => {
    if (isAdmin()) {
      return [
        { text: 'Admin Dashboard', icon: <AdminPanelSettingsIcon />, path: '/admin-dashboard' },
        { text: 'User Management', icon: <PersonIcon />, path: '/admin-dashboard/users' },
        { text: 'System Settings', icon: <SettingsIcon />, path: '/admin-dashboard/settings' },
        { text: 'Activity Logs', icon: <HistoryIcon />, path: '/admin-dashboard/activity' },
        { text: 'Analytics', icon: <TimelineIcon />, path: '/admin-dashboard/analytics' },
        { text: 'Camera Assignments', icon: <AssignmentIcon />, path: '/admin-dashboard/assignments' },
      ];
    } else if (isSecurityOfficer()) {
      return [
        { text: 'Security Dashboard', icon: <SecurityIcon />, path: '/security-dashboard' },
      ];
    } else if (isGatekeeper()) {
      return [
        { text: 'Gatekeeper Dashboard', icon: <MeetingRoomIcon />, path: '/gatekeeper-dashboard' },
      ];
    } else if (isOperator()) {
      return [
        { text: 'Operator Dashboard', icon: <LocalPoliceIcon />, path: '/operator-dashboard' },
      ];
    } else if (isViewer()) {
      return [
        { text: 'Viewer Dashboard', icon: <VisibilityIcon />, path: '/viewer-dashboard' },
      ];
    }
    return [];
  };

  const getSettingsMenuItem = () => {
    // Only admins can access settings
    return [];
  };

  const menuItems = [
    ...getRoleSpecificMenuItems(),
    ...getCommonMenuItems(),
    ...getSettingsMenuItem(),
  ];

  const drawer = (
    <div>
      <Toolbar>
        <Typography 
          variant="h6" 
          noWrap
          sx={{ cursor: 'pointer' }}
          onClick={() => {
            navigate('/');
            setMobileOpen(false);
          }}
        >
          Security System
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        {menuItems.map((item) => (
          <ListItem
            button
            key={item.text}
            onClick={() => {
              navigate(item.path);
              setMobileOpen(false);
            }}
            selected={location.pathname === item.path}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.text} />
          </ListItem>
        ))}
      </List>
    </div>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography 
            variant="h6" 
            noWrap 
            component="div" 
            sx={{ 
              flexGrow: 1,
              cursor: 'pointer'
            }}
            onClick={() => navigate('/')}
          >
            Anomaly Detection System
          </Typography>
          
          {user && (
            <>
              <Button 
                color="inherit" 
                onClick={handleMenuOpen}
                startIcon={<AccountCircleIcon />}
              >
                {user.username || user.email}
              </Button>
              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
              >
                <MenuItem disabled>
                  <Typography variant="body2" color="textSecondary">
                    Role: {user.role}
                  </Typography>
                </MenuItem>
                <Divider />
                <MenuItem onClick={handleLogout}>
                  <ListItemIcon>
                    <ExitToAppIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText primary="Logout" />
                </MenuItem>
              </Menu>
            </>
          )}
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true,
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}

export default Layout; 