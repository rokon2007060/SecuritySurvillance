import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  IconButton,
  Button,
  Slider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Tooltip,
  FormControlLabel,
  Switch
} from '@mui/material';
import {
  ArrowUpward,
  ArrowDownward,
  ArrowBack,
  ArrowForward,
  Add as ZoomInIcon,
  Remove as ZoomOutIcon,
  Videocam as CameraIcon,
  Save as SaveIcon,
  Home as HomeIcon,
  RotateLeft,
  RotateRight,
  Delete as DeleteIcon
} from '@mui/icons-material';
import axios from 'axios';

const PTZControls = ({ cameraId, onError }) => {
  const [presets, setPresets] = useState([]);
  const [autoTrackEnabled, setAutoTrackEnabled] = useState(false);
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [currentPosition, setCurrentPosition] = useState({
    pan: 180, // 0-360 degrees
    tilt: 0,  // -90 to 90 degrees
    zoom: 1   // 1x to 10x
  });
  
  // Fetch camera presets on component mount
  useEffect(() => {
    if (cameraId) {
      fetchCameraDetails();
    }
  }, [cameraId]);
  
  const fetchCameraDetails = async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/camera-management/${cameraId}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      if (response.data && response.data.settings && response.data.settings.ptz) {
        const { ptz } = response.data.settings;
        setPresets(ptz.presets || []);
        setAutoTrackEnabled(ptz.autoTrack || false);
      }
    } catch (error) {
      console.error('Error fetching camera details:', error);
      if (onError) onError('Failed to fetch camera details');
    }
  };
  
  const handlePTZCommand = async (command, value = null) => {
    try {
      let endpoint = '';
      let data = {};
      
      switch (command) {
        case 'pan_left':
          endpoint = 'ptz';
          data = { pan: -0.5, tilt: 0, zoom: 0 };
          break;
        case 'pan_right':
          endpoint = 'ptz';
          data = { pan: 0.5, tilt: 0, zoom: 0 };
          break;
        case 'tilt_up':
          endpoint = 'ptz';
          data = { pan: 0, tilt: 0.5, zoom: 0 };
          break;
        case 'tilt_down':
          endpoint = 'ptz';
          data = { pan: 0, tilt: -0.5, zoom: 0 };
          break;
        case 'zoom_in':
          endpoint = 'ptz';
          data = { pan: 0, tilt: 0, zoom: 0.5 };
          break;
        case 'zoom_out':
          endpoint = 'ptz';
          data = { pan: 0, tilt: 0, zoom: -0.5 };
          break;
        case 'absolute':
          endpoint = 'absolute';
          data = value;
          break;
        case 'preset':
          endpoint = `preset/${value}`;
          break;
        case 'stop':
          endpoint = 'stop';
          break;
        default:
          console.error('Unknown PTZ command:', command);
          return;
      }
      
      const response = await axios.post(
        `http://localhost:5000/api/ptz/${cameraId}/${endpoint}`, 
        data,
        {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        }
      );
      
      console.log('PTZ command response:', response.data);
      
      // Update current position if available in response
      if (response.data && response.data.position) {
        setCurrentPosition(response.data.position);
      }
    } catch (error) {
      console.error('Error sending PTZ command:', error);
      if (onError) onError('Failed to send camera command');
    }
  };
  
  const handleAutoTrackToggle = async () => {
    try {
      const newAutoTrackState = !autoTrackEnabled;
      
      await axios.put(
        `http://localhost:5000/api/camera-management/${cameraId}`, 
        {
          settings: {
            ptz: {
              autoTrack: newAutoTrackState
            }
          }
        },
        {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        }
      );
      
      setAutoTrackEnabled(newAutoTrackState);
    } catch (error) {
      console.error('Error updating auto-track setting:', error);
      if (onError) onError('Failed to update auto-track setting');
    }
  };
  
  const savePreset = async () => {
    if (!newPresetName.trim()) {
      if (onError) onError('Preset name cannot be empty');
      return;
    }
    
    try {
      // In a real implementation, we would get the current PTZ position from the camera
      // For now, we'll use the simulated position
      const newPreset = {
        name: newPresetName,
        position: { ...currentPosition }
      };
      
      const updatedPresets = [...presets, newPreset];
      
      await axios.put(
        `http://localhost:5000/api/camera-management/${cameraId}`, 
        {
          settings: {
            ptz: {
              presets: updatedPresets
            }
          }
        },
        {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        }
      );
      
      setPresets(updatedPresets);
      setPresetDialogOpen(false);
      setNewPresetName('');
    } catch (error) {
      console.error('Error saving preset:', error);
      if (onError) onError('Failed to save preset');
    }
  };
  
  const goToPreset = (presetId) => {
    handlePTZCommand('preset', presetId);
  };
  
  const deletePreset = async (presetId) => {
    try {
      const updatedPresets = presets.filter(preset => preset._id !== presetId);
      
      await axios.put(
        `http://localhost:5000/api/camera-management/${cameraId}`, 
        {
          settings: {
            ptz: {
              presets: updatedPresets
            }
          }
        },
        {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        }
      );
      
      setPresets(updatedPresets);
    } catch (error) {
      console.error('Error deleting preset:', error);
      if (onError) onError('Failed to delete preset');
    }
  };
  
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="h6" gutterBottom>
        PTZ Camera Controls
      </Typography>
      
      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" gutterBottom>
              Camera Movement
            </Typography>
            
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 2 }}>
              {/* Up button */}
              <IconButton 
                color="primary"
                onClick={() => handlePTZCommand('tilt_up')}
                sx={{ mb: 1 }}
              >
                <ArrowUpward />
              </IconButton>
              
              {/* Left, Home, Right buttons */}
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('pan_left')}
                  sx={{ mr: 1 }}
                >
                  <ArrowBack />
                </IconButton>
                
                <IconButton 
                  color="secondary"
                  onClick={() => handlePTZCommand('absolute', { pan: 180, tilt: 0, zoom: 1 })}
                  sx={{ mx: 1 }}
                >
                  <HomeIcon />
                </IconButton>
                
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('pan_right')}
                  sx={{ ml: 1 }}
                >
                  <ArrowForward />
                </IconButton>
              </Box>
              
              {/* Down button */}
              <IconButton 
                color="primary"
                onClick={() => handlePTZCommand('tilt_down')}
                sx={{ mt: 1 }}
              >
                <ArrowDownward />
              </IconButton>
            </Box>
            
            <Box sx={{ mt: 3, mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Zoom: {currentPosition.zoom.toFixed(1)}x
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('zoom_out')}
                  size="small"
                >
                  <ZoomOutIcon />
                </IconButton>
                
                <Slider
                  value={currentPosition.zoom}
                  min={1}
                  max={10}
                  step={0.1}
                  onChange={(e, value) => setCurrentPosition({ ...currentPosition, zoom: value })}
                  onChangeCommitted={(e, value) => handlePTZCommand('absolute', { ...currentPosition, zoom: value })}
                  sx={{ mx: 2, flexGrow: 1 }}
                />
                
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('zoom_in')}
                  size="small"
                >
                  <ZoomInIcon />
                </IconButton>
              </Box>
            </Box>
            
            <Box sx={{ mt: 3 }}>
              <Typography variant="subtitle2" gutterBottom>
                Pan: {currentPosition.pan.toFixed(0)}°
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('pan_left')}
                  size="small"
                >
                  <RotateLeft />
                </IconButton>
                
                <Slider
                  value={currentPosition.pan}
                  min={0}
                  max={360}
                  step={5}
                  onChange={(e, value) => setCurrentPosition({ ...currentPosition, pan: value })}
                  onChangeCommitted={(e, value) => handlePTZCommand('absolute', { ...currentPosition, pan: value })}
                  sx={{ mx: 2, flexGrow: 1 }}
                />
                
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('pan_right')}
                  size="small"
                >
                  <RotateRight />
                </IconButton>
              </Box>
            </Box>
            
            <Box sx={{ mt: 3 }}>
              <Typography variant="subtitle2" gutterBottom>
                Tilt: {currentPosition.tilt.toFixed(0)}°
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('tilt_down')}
                  size="small"
                >
                  <ArrowDownward />
                </IconButton>
                
                <Slider
                  value={currentPosition.tilt}
                  min={-90}
                  max={90}
                  step={5}
                  onChange={(e, value) => setCurrentPosition({ ...currentPosition, tilt: value })}
                  onChangeCommitted={(e, value) => handlePTZCommand('absolute', { ...currentPosition, tilt: value })}
                  sx={{ mx: 2, flexGrow: 1 }}
                />
                
                <IconButton 
                  color="primary"
                  onClick={() => handlePTZCommand('tilt_up')}
                  size="small"
                >
                  <ArrowUpward />
                </IconButton>
              </Box>
            </Box>
            
            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-between' }}>
              <Button 
                variant="contained" 
                color="secondary"
                onClick={() => handlePTZCommand('stop')}
              >
                Stop Movement
              </Button>
              
              <Button 
                variant="contained"
                color="primary"
                startIcon={<SaveIcon />}
                onClick={() => setPresetDialogOpen(true)}
              >
                Save Preset
              </Button>
            </Box>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle1">
                Camera Presets
              </Typography>
              
              <FormControlLabel
                control={
                  <Switch
                    checked={autoTrackEnabled}
                    onChange={handleAutoTrackToggle}
                    color="primary"
                  />
                }
                label="Auto-tracking"
              />
            </Box>
            
            <List dense>
              {presets.map((preset) => (
                <ListItem 
                  key={preset._id || preset.name} 
                  button
                  onClick={() => goToPreset(preset._id)}
                >
                  <ListItemText 
                    primary={preset.name} 
                    secondary={
                      `Pan: ${preset.position?.pan || 0}°, Tilt: ${preset.position?.tilt || 0}°, Zoom: ${preset.position?.zoom || 1}x`
                    }
                  />
                  <ListItemSecondaryAction>
                    <Tooltip title="Delete Preset">
                      <IconButton 
                        edge="end" 
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePreset(preset._id);
                        }}
                        size="small"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
            
            {presets.length === 0 && (
              <Typography variant="body2" color="textSecondary" align="center" sx={{ mt: 2 }}>
                No presets defined. Use the "Save Preset" button to create one.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
      
      {/* Save Preset Dialog */}
      <Dialog open={presetDialogOpen} onClose={() => setPresetDialogOpen(false)}>
        <DialogTitle>Save Camera Preset</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Preset Name"
            fullWidth
            value={newPresetName}
            onChange={(e) => setNewPresetName(e.target.value)}
          />
          
          <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
            Current Position:
            Pan: {currentPosition.pan.toFixed(0)}°,
            Tilt: {currentPosition.tilt.toFixed(0)}°,
            Zoom: {currentPosition.zoom.toFixed(1)}x
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPresetDialogOpen(false)}>Cancel</Button>
          <Button onClick={savePreset} color="primary" variant="contained" sx={{ color: '#FFFFFF' }}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default PTZControls; 