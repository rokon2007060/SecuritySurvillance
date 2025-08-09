import React, { useState } from 'react';
import { 
  Card, CardContent, CardHeader, CardActions, 
  Button, Typography, Box, IconButton, Menu, MenuItem 
} from '@mui/material';
import {
  Videocam as VideocamIcon,
  MoreVert as MoreIcon,
  PlayArrow as PlayIcon,
  Stop as StopIcon,
  Settings as SettingsIcon,
  BugReport as TestIcon
} from '@mui/icons-material';
import CameraTestDialog from './CameraTestDialog';

const CameraCard = ({ camera, onViewStream, onEditCamera, onDeleteCamera }) => {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  
  const handleMenuOpen = (event) => {
    setMenuAnchor(event.currentTarget);
  };
  
  const handleMenuClose = () => {
    setMenuAnchor(null);
  };
  
  const handleOpenTestDialog = () => {
    handleMenuClose();
    setTestDialogOpen(true);
  };

  return (
    <>
      <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' , bgcolor: 'darkgray'}}>
        <CardHeader
          avatar={<VideocamIcon />}
          title={camera.name}
          subheader={camera.location}
          action={
            <IconButton onClick={handleMenuOpen}>
              <MoreIcon />
            </IconButton>
          }
        />
        
        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={handleMenuClose}
        >
          <MenuItem onClick={() => { handleMenuClose(); onEditCamera(camera); }}>
            <SettingsIcon fontSize="small" sx={{ mr: 1 }} />
            Edit
          </MenuItem>
          <MenuItem onClick={() => { handleMenuClose(); onDeleteCamera(camera); }}>
            <StopIcon fontSize="small" sx={{ mr: 1 }} />
            Delete
          </MenuItem>
          <MenuItem onClick={handleOpenTestDialog}>
            <TestIcon fontSize="small" sx={{ mr: 1 }} />
            Test Detection
          </MenuItem>
        </Menu>
        
        <CardContent sx={{ flexGrow: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Type: {camera.type === 'ip_camera' ? 'IP Camera' : 'Webcam'}
          </Typography>
          {camera.ipAddress && (
            <Typography variant="body2" color="text.secondary" noWrap>
              IP: {camera.ipAddress}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            Status: <Box component="span" sx={{ color: camera.status === 'active' ? 'success.main' : 'error.main' }}>
              {camera.status}
            </Box>
          </Typography>
        </CardContent>
        
        <CardActions>
          <Button 
            size="small" 
            startIcon={<PlayIcon />}
            onClick={() => onViewStream(camera)}
            fullWidth
          >
            View Stream
          </Button>
        </CardActions>
      </Card>
      
      <CameraTestDialog 
        open={testDialogOpen} 
        onClose={() => setTestDialogOpen(false)} 
        camera={camera} 
      />
    </>
  );
};

export default CameraCard;

