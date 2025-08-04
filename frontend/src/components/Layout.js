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
  Avatar,
  Chip,
  Badge,
  ListItemButton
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
import NotificationsIcon from '@mui/icons-material/Notifications';
import { useUser } from '../contexts/UserContext';

const drawerWidth = 280;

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

  const getRoleDisplayName = (role) => {
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'security_officer':
        return 'Security Officer';
      case 'gatekeeper':
        return 'Gatekeeper';
      case 'operator':
        return 'Operator';
      case 'viewer':
        return 'Viewer';
      default:
        return 'User';
    }
  };

  const getRoleIcon = (role) => {
    switch (role) {
      case 'admin':
        return <AdminPanelSettingsIcon />;
      case 'security_officer':
        return <SecurityIcon />;
      case 'gatekeeper':
        return <MeetingRoomIcon />;
      case 'operator':
        return <PersonIcon />;
      case 'viewer':
        return <VisibilityIcon />;
      default:
        return <PersonIcon />;
    }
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
        { text: 'Admin Dashboard', icon: <DashboardIcon />, path: '/admin-dashboard' },
        { text: 'Camera Management', icon: <VideocamIcon />, path: '/camera-management' },
        { text: 'Anomaly Review', icon: <AssignmentIcon />, path: '/anomaly-review' },
      ];
    } else if (isSecurityOfficer()) {
      return [
        { text: 'Security Dashboard', icon: <DashboardIcon />, path: '/security-dashboard' },
        { text: 'Anomaly Review', icon: <AssignmentIcon />, path: '/anomaly-review' },
      ];
    } else if (isGatekeeper()) {
      return [
        { text: 'Gatekeeper Dashboard', icon: <DashboardIcon />, path: '/gatekeeper-dashboard' },
      ];
    } else if (isOperator()) {
      return [
        { text: 'Operator Dashboard', icon: <DashboardIcon />, path: '/operator-dashboard' },
      ];
    } else if (isViewer()) {
      return [
        { text: 'Viewer Dashboard', icon: <DashboardIcon />, path: '/viewer-dashboard' },
      ];
    }
    
    return [];
  };

  const getSettingsMenuItem = () => {
    if (isAdmin() || isSecurityOfficer()) {
      return { text: 'Settings', icon: <SettingsIcon />, path: '/settings' };
    }
    return null;
  };

  const menuItems = [
    ...getRoleSpecificMenuItems(),
    ...getCommonMenuItems(),
  ];

  const settingsItem = getSettingsMenuItem();
  if (settingsItem) {
    menuItems.push(settingsItem);
  }

  const drawer = (
    <Box sx={{ 
      background: 'linear-gradient(180deg, #1e3a8a 0%, #1e40af 100%)',
      height: '100%',
      color: 'white'
    }}>
      <Toolbar sx={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        py: 3
      }}>
        <SecurityIcon sx={{ fontSize: 32, mr: 2 }} />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Security System
        </Typography>
      </Toolbar>
      
      <Divider sx={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', mx: 2 }} />
      
      <Box sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          <Avatar sx={{ 
            bgcolor: 'rgba(255, 255, 255, 0.2)', 
            mr: 2,
            width: 48,
            height: 48
          }}>
            {getRoleIcon(user?.role)}
          </Avatar>
          <Box>
            <Typography variant="body1" sx={{ fontWeight: 600, color: 'white' }}>
              {user?.name || 'User'}
            </Typography>
            <Chip
              label={getRoleDisplayName(user?.role)}
              size="small"
              sx={{ 
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                color: 'white',
                fontWeight: 500,
                fontSize: '0.75rem'
              }}
            />
          </Box>
        </Box>
      </Box>

      <List sx={{ px: 2 }}>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding sx={{ mb: 1 }}>
            <ListItemButton
              onClick={() => navigate(item.path)}
              selected={location.pathname === item.path}
              sx={{
                borderRadius: 2,
                color: 'white',
                '&.Mui-selected': {
                  backgroundColor: 'rgba(255, 255, 255, 0.2)',
                  '&:hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.25)'
                  }
                },
                '&:hover': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)'
                }
              }}
            >
              <ListItemIcon sx={{ color: 'white', minWidth: 40 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText 
                primary={item.text} 
                sx={{ 
                  '& .MuiListItemText-primary': {
                    fontWeight: 500
                  }
                }}
              />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      {/* App Bar */}
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
          background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
        }}
      >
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
          
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
            Professional Security Surveillance System
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <IconButton color="inherit">
              <Badge badgeContent={4} color="error">
                <NotificationsIcon />
              </Badge>
            </IconButton>
            
            <IconButton
              onClick={handleMenuOpen}
              sx={{ color: 'white' }}
            >
              <Avatar sx={{ 
                bgcolor: 'rgba(255, 255, 255, 0.2)',
                width: 40,
                height: 40
              }}>
                {getRoleIcon(user?.role)}
              </Avatar>
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      {/* Profile Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            mt: 1
          }
        }}
      >
        <MenuItem onClick={handleMenuClose}>
          <ListItemIcon>
            <PersonIcon fontSize="small" />
          </ListItemIcon>
          Profile
        </MenuItem>
        <MenuItem onClick={handleMenuClose}>
          <ListItemIcon>
            <SettingsIcon fontSize="small" />
          </ListItemIcon>
          Settings
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <ExitToAppIcon fontSize="small" />
          </ListItemIcon>
          Logout
        </MenuItem>
      </Menu>

      {/* Drawer */}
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
            '& .MuiDrawer-paper': { 
              boxSizing: 'border-box', 
              width: drawerWidth,
              background: 'linear-gradient(180deg, #1e3a8a 0%, #1e40af 100%)'
            },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { 
              boxSizing: 'border-box', 
              width: drawerWidth,
              background: 'linear-gradient(180deg, #1e3a8a 0%, #1e40af 100%)'
            },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      {/* Main Content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
          minHeight: '100vh'
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}

export default Layout; 