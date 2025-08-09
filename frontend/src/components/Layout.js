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
  Badge,
  Chip,
  Tooltip,
  Fade,
  Slide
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
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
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

  const getCommonMenuItems = () => {
    if (isAdmin()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages', badge: 3 },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies', badge: 5 },
        { text: 'Settings', icon: <SettingsIcon />, path: '/settings' },
      ];
    } else if (isSecurityOfficer()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages', badge: 2 },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies', badge: 3 },
      ];
    } else if (isOperator()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages', badge: 1 },
        { text: 'Anomalies', icon: <WarningIcon />, path: '/anomalies', badge: 2 },
      ];
    } else if (isGatekeeper()) {
      return [
        { text: 'Messages', icon: <MessageIcon />, path: '/messages', badge: 1 },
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
        { text: 'Admin Dashboard', icon: <AdminPanelSettingsIcon />, path: '/admin-dashboard', primary: true },
        { text: 'User Management', icon: <PersonIcon />, path: '/admin-dashboard/users' },
        { text: 'Camera Management', icon: <VideocamIcon />, path: '/admin-dashboard/cameras' },
        { text: 'System Settings', icon: <SettingsIcon />, path: '/admin-dashboard/settings' },
        { text: 'Activity Logs', icon: <HistoryIcon />, path: '/admin-dashboard/activity' },
        { text: 'Analytics', icon: <TimelineIcon />, path: '/admin-dashboard/analytics' },
        { text: 'Camera Assignments', icon: <AssignmentIcon />, path: '/admin-dashboard/assignments' },
      ];
    } else if (isSecurityOfficer()) {
      return [
        { text: 'Security Dashboard', icon: <SecurityIcon />, path: '/security-dashboard', primary: true },
      ];
    } else if (isGatekeeper()) {
      return [
        { text: 'Gatekeeper Dashboard', icon: <MeetingRoomIcon />, path: '/gatekeeper-dashboard', primary: true },
      ];
    } else if (isOperator()) {
      return [
        { text: 'Operator Dashboard', icon: <LocalPoliceIcon />, path: '/operator-dashboard', primary: true },
      ];
    } else if (isViewer()) {
      return [
        { text: 'Viewer Dashboard', icon: <VisibilityIcon />, path: '/viewer-dashboard', primary: true },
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
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ 
        background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
        color: 'white',
        minHeight: '80px !important',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Box sx={{ textAlign: 'center' }}>
        <Typography 
          variant="h6" 
            sx={{ 
              fontWeight: 700,
              fontSize: '1.25rem',
              letterSpacing: '0.5px',
              textShadow: '0 2px 4px rgba(0,0,0,0.3)'
          }}
        >
          Security System
        </Typography>
          <Typography 
            variant="caption" 
            sx={{ 
              opacity: 0.9,
              fontSize: '0.75rem',
              letterSpacing: '1px'
            }}
          >
            ENTERPRISE GRADE
          </Typography>
        </Box>
      </Toolbar>
      
      <Divider sx={{ borderColor: '#475569' }} />
      
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        <List sx={{ py: 1 }}>
          {menuItems.map((item, index) => {
            const isSelected = location.pathname === item.path;
            const isPrimary = item.primary;
            
            return (
              <ListItem
                key={item.text}
                sx={{
                  mx: 1,
                  mb: 0.5,
                  borderRadius: '12px',
                  backgroundColor: isSelected 
                    ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.15) 0%, rgba(29, 78, 216, 0.15) 100%)'
                    : 'transparent',
                  border: isSelected ? '1px solid rgba(37, 99, 235, 0.3)' : '1px solid transparent',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  '&:hover': {
                    backgroundColor: isSelected 
                      ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.2) 0%, rgba(29, 78, 216, 0.2) 100%)'
                      : 'rgba(248, 250, 252, 0.05)',
                    transform: 'translateX(4px)',
                  },
                  ...(isPrimary && {
                    mt: 2,
                    mb: 1,
                    backgroundColor: 'rgba(220, 38, 38, 0.1)',
                    border: '1px solid rgba(220, 38, 38, 0.3)',
                    '&:hover': {
                      backgroundColor: 'rgba(220, 38, 38, 0.15)',
                    }
                  })
                }}
                onClick={() => {
                  navigate(item.path);
                  setMobileOpen(false);
                }}
              >
                <ListItemIcon sx={{ 
                  color: isSelected ? '#3B82F6' : isPrimary ? '#EF4444' : '#CBD5E1',
                  minWidth: '40px'
                }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText 
                  primary={item.text} 
                  sx={{
                    '& .MuiListItemText-primary': {
                      fontWeight: isSelected || isPrimary ? 600 : 400,
                      color: isSelected ? '#3B82F6' : isPrimary ? '#EF4444' : '#F1F5F9',
                      fontSize: isPrimary ? '0.95rem' : '0.875rem',
                    }
                  }}
                />
                {item.badge && (
                  <Badge 
                    badgeContent={item.badge} 
                    color="error"
                    sx={{
                      '& .MuiBadge-badge': {
                        backgroundColor: '#EF4444',
                        color: 'white',
                        fontWeight: 600,
                        fontSize: '0.7rem',
                      }
                    }}
                  />
                )}
              </ListItem>
            );
          })}
        </List>
      </Box>
      
      <Divider sx={{ borderColor: '#475569' }} />
      
      <Box sx={{ p: 2 }}>
        <Chip
          label={`${user?.role?.toUpperCase() || 'USER'}`}
          color="primary"
          size="small"
          sx={{ 
            width: '100%',
            fontWeight: 600,
            fontSize: '0.75rem',
            letterSpacing: '0.5px'
          }}
        />
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar 
        position="fixed" 
        sx={{ 
          zIndex: (theme) => theme.zIndex.drawer + 1,
          background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #475569',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)'
        }}
      >
        <Toolbar sx={{ minHeight: '70px !important' }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ 
              mr: 2, 
              display: { sm: 'none' },
              '&:hover': {
                backgroundColor: 'rgba(248, 250, 252, 0.1)',
              }
            }}
          >
            <MenuIcon />
          </IconButton>
          
          <Typography 
            variant="h6" 
            noWrap 
            component="div" 
            sx={{ 
              flexGrow: 1,
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '1.5rem',
              background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              '&:hover': {
                background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
              }
            }}
            onClick={() => navigate('/')}
          >
            <VideocamIcon sx={{ 
              fontSize: '2rem',
              background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }} />
            GuardEye
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title="Notifications">
              <IconButton 
                color="inherit"
                sx={{ 
                  '&:hover': {
                    backgroundColor: 'rgba(248, 250, 252, 0.1)',
                  }
                }}
              >
                <Badge badgeContent={4} color="error">
                  <NotificationsActiveIcon />
                </Badge>
              </IconButton>
            </Tooltip>
            
            {user && (
              <>
                <Button 
                  color="inherit" 
                  onClick={handleMenuOpen}
                  startIcon={<AccountCircleIcon />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    '&:hover': {
                      backgroundColor: 'rgba(248, 250, 252, 0.1)',
                    }
                  }}
                >
                  {user.username || user.email}
                </Button>
                <Menu
                  anchorEl={anchorEl}
                  open={Boolean(anchorEl)}
                  onClose={handleMenuClose}
                  TransitionComponent={Fade}
                  PaperProps={{
                    sx: {
                      background: 'linear-gradient(145deg,rgb(204, 209, 218) 0%,rgb(197, 206, 218) 100%)',
                      border: '1px solid #475569',
                      borderRadius: '12px',
                      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
                      minWidth: '200px',
                    }
                  }}
                >
                  <MenuItem disabled>
                    <Typography variant="body2" color="textSecondary" sx={{ fontWeight: 600 }}>
                      Role: {user.role?.toUpperCase()}
                    </Typography>
                  </MenuItem>
                  <Divider sx={{ borderColor: '#475569' }} />
                  <MenuItem onClick={handleLogout} sx={{ 
                    '&:hover': {
                      backgroundColor: 'rgba(255, 255, 68, 0.1)',
                    }
                  }}>
                    <ListItemIcon>
                      <ExitToAppIcon fontSize="small" color="error" />
                    </ListItemIcon>
                    <ListItemText primary="Logout" />
                  </MenuItem>
                </Menu>
              </>
            )}
          </Box>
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
            '& .MuiDrawer-paper': { 
              boxSizing: 'border-box', 
              width: drawerWidth,
              background: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)',
              borderRight: '1px solid #475569',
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
              background: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)',
              borderRight: '1px solid #475569',
            },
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
          background: '#FFFFFF',
          minHeight: '100vh',
        }}
      >
        <Toolbar />
        <Slide direction="up" in={true} mountOnEnter unmountOnExit>
          <Box>
            {children}
          </Box>
        </Slide>
      </Box>
    </Box>
  );
}

export default Layout; 