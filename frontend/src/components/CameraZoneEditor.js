import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  Slider,
  FormControlLabel,
  Switch,
  Paper,
  Grid,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Tooltip
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Save as SaveIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon
} from '@mui/icons-material';
import axios from 'axios';

const CameraZoneEditor = ({ cameraId, onZonesUpdated }) => {
  const [zones, setZones] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [zoneForm, setZoneForm] = useState({
    name: '',
    description: '',
    sensitivity: 0.7,
    isActive: true,
    ignoreZone: false
  });
  const [editMode, setEditMode] = useState(false);
  const [cameraImage, setCameraImage] = useState(null);
  
  const canvasRef = useRef(null);
  
  // Fetch camera zones on component mount
  useEffect(() => {
    if (cameraId) {
      fetchCameraZones();
      fetchCameraSnapshot();
    }
  }, [cameraId]);
  
  // Draw zones on canvas whenever zones change
  useEffect(() => {
    drawZones();
  }, [zones, selectedZone, cameraImage]);
  
  const fetchCameraZones = async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/camera-management/${cameraId}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      if (response.data && response.data.zones) {
        setZones(response.data.zones);
      }
    } catch (error) {
      console.error('Error fetching camera zones:', error);
    }
  };
  
  const fetchCameraSnapshot = async () => {
    try {
      // In a real implementation, this would fetch a snapshot from the camera
      // For now, we'll use a placeholder image
      // setCameraImage('http://localhost:5000/api/camera-management/${cameraId}/snapshot');
      
      // Placeholder: use a gray background
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#1a202c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid
      ctx.fillStyle = '#4a5568';
      ctx.font = '24px Arial';
      ctx.fillText('Camera Preview', 240, 240);
      setCameraImage(canvas.toDataURL());
    } catch (error) {
      console.error('Error fetching camera snapshot:', error);
    }
  };
  
  const drawZones = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw camera image if available
    if (cameraImage) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        // Draw all zones
        zones.forEach((zone, index) => {
          const isSelected = selectedZone && selectedZone._id === zone._id;
          
          if (zone.coordinates && zone.coordinates.length > 2) {
            ctx.beginPath();
            ctx.moveTo(zone.coordinates[0][0], zone.coordinates[0][1]);
            
            for (let i = 1; i < zone.coordinates.length; i++) {
              ctx.lineTo(zone.coordinates[i][0], zone.coordinates[i][1]);
            }
            
            ctx.closePath();
            
            // Fill with semi-transparent color
            const zoneColor = zone.type === 'selected' 
              ? '#ed8936' // Orange for selected
              : zone.type === 'ignore' 
              ? '#e53e3e' // Red for ignore zones
              : '#38a169'; // Green for normal zones
                
            ctx.fill();
            
            // Stroke with solid color
            ctx.strokeStyle = isSelected 
              ? '#FFA500' // Orange for selected
              : zone.ignoreZone 
                ? '#FF0000' // Red for ignore zones
                : '#00FF00'; // Green for normal zones
                
            ctx.lineWidth = isSelected ? 3 : 2;
            ctx.stroke();
            
            // Draw zone name
            ctx.fillStyle = '#ffffff';
            ctx.font = '14px Arial';
            const centerX = zone.coordinates.reduce((sum, point) => sum + point[0], 0) / zone.coordinates.length;
            const centerY = zone.coordinates.reduce((sum, point) => sum + point[1], 0) / zone.coordinates.length;
            ctx.fillText(zone.name, centerX, centerY);
          }
        });
        
        // Draw current points if drawing
        if (isDrawing && currentPoints.length > 0) {
          ctx.beginPath();
          ctx.moveTo(currentPoints[0][0], currentPoints[0][1]);
          
          for (let i = 1; i < currentPoints.length; i++) {
            ctx.lineTo(currentPoints[i][0], currentPoints[i][1]);
          }
          
          // Connect to first point if we have at least 3 points
          if (currentPoints.length >= 3) {
            ctx.lineTo(currentPoints[0][0], currentPoints[0][1]);
          }
          
          ctx.strokeStyle = '#ed8936'; // Amber for drawing
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      };
      img.src = cameraImage;
    }
  };
  
  const handleCanvasClick = (e) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Add point to current points
    setCurrentPoints([...currentPoints, [x, y]]);
  };
  
  const startDrawing = () => {
    setIsDrawing(true);
    setCurrentPoints([]);
    setSelectedZone(null);
  };
  
  const finishDrawing = () => {
    if (currentPoints.length < 3) {
      alert('A zone must have at least 3 points');
      return;
    }
    
    setIsDrawing(false);
    setDialogOpen(true);
    setEditMode(false);
    setZoneForm({
      name: `Zone ${zones.length + 1}`,
      description: '',
      sensitivity: 0.7,
      isActive: true,
      ignoreZone: false
    });
  };
  
  const cancelDrawing = () => {
    setIsDrawing(false);
    setCurrentPoints([]);
  };
  
  const handleFormChange = (e) => {
    const { name, value, checked, type } = e.target;
    setZoneForm({
      ...zoneForm,
      [name]: type === 'checkbox' ? checked : value
    });
  };
  
  const handleSensitivityChange = (e, newValue) => {
    setZoneForm({
      ...zoneForm,
      sensitivity: newValue
    });
  };
  
  const saveZone = async () => {
    try {
      const zoneData = {
        ...zoneForm,
        coordinates: currentPoints
      };
      
      if (editMode && selectedZone) {
        // Update existing zone
        const updatedZones = zones.map(zone => 
          zone._id === selectedZone._id ? { ...zone, ...zoneData } : zone
        );
        setZones(updatedZones);
      } else {
        // Add new zone
        const newZone = {
          ...zoneData,
          _id: `temp_${Date.now()}` // Temporary ID until saved to backend
        };
        setZones([...zones, newZone]);
      }
      
      // In a real implementation, save to backend
      await saveCameraZones([...zones, zoneData]);
      
      setDialogOpen(false);
      setCurrentPoints([]);
      
      if (onZonesUpdated) {
        onZonesUpdated(zones);
      }
    } catch (error) {
      console.error('Error saving zone:', error);
      alert('Error saving zone');
    }
  };
  
  const editZone = (zone) => {
    setSelectedZone(zone);
    setZoneForm({
      name: zone.name,
      description: zone.description || '',
      sensitivity: zone.sensitivity || 0.7,
      isActive: zone.isActive !== false, // Default to true if not specified
      ignoreZone: zone.ignoreZone || false
    });
    setEditMode(true);
    setDialogOpen(true);
  };
  
  const deleteZone = async (zoneId) => {
    try {
      const updatedZones = zones.filter(zone => zone._id !== zoneId);
      setZones(updatedZones);
      
      // In a real implementation, save to backend
      await saveCameraZones(updatedZones);
      
      if (selectedZone && selectedZone._id === zoneId) {
        setSelectedZone(null);
      }
      
      if (onZonesUpdated) {
        onZonesUpdated(updatedZones);
      }
    } catch (error) {
      console.error('Error deleting zone:', error);
      alert('Error deleting zone');
    }
  };
  
  const saveCameraZones = async (updatedZones) => {
    try {
      await axios.put(`http://localhost:5000/api/camera-management/${cameraId}`, {
        zones: updatedZones
      }, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
    } catch (error) {
      console.error('Error saving camera zones:', error);
      throw error;
    }
  };
  
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="h6" gutterBottom>
        Camera Zone Editor
      </Typography>
      
      <Grid container spacing={2}>
        <Grid item xs={12} md={8}>
          <Paper 
            sx={{ 
              position: 'relative', 
              height: 480, 
              width: '100%',
              cursor: isDrawing ? 'crosshair' : 'default'
            }}
          >
            <canvas 
              ref={canvasRef} 
              width={640} 
              height={480} 
              onClick={handleCanvasClick}
              style={{ width: '100%', height: '100%' }}
            />
            
            {isDrawing && (
              <Box sx={{ position: 'absolute', bottom: 10, right: 10 }}>
                <Button 
                  variant="contained" 
                  color="primary" 
                  onClick={finishDrawing}
                  sx={{ mr: 1 }}
                >
                  Finish
                </Button>
                <Button 
                  variant="outlined" 
                  color="secondary" 
                  onClick={cancelDrawing}
                >
                  Cancel
                </Button>
              </Box>
            )}
            
            {!isDrawing && (
              <Box sx={{ position: 'absolute', bottom: 10, right: 10 }}>
                <Button 
                  variant="contained" 
                  color="primary" 
                  startIcon={<AddIcon />}
                  onClick={startDrawing}
                >
                  Draw Zone
                </Button>
              </Box>
            )}
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle1" gutterBottom>
              Camera Zones
            </Typography>
            
            <List dense>
              {zones.map((zone) => (
                <ListItem 
                  key={zone._id} 
                  button 
                  selected={selectedZone && selectedZone._id === zone._id}
                  onClick={() => setSelectedZone(zone)}
                >
                  <ListItemText 
                    primary={zone.name} 
                    secondary={
                      <>
                        {zone.description && <span>{zone.description}<br/></span>}
                        <span>
                          Sensitivity: {zone.sensitivity || 0.7}
                          {zone.ignoreZone && ' • Ignore Zone'}
                          {zone.isActive === false && ' • Inactive'}
                        </span>
                      </>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Tooltip title="Edit Zone">
                      <IconButton 
                        edge="end" 
                        onClick={() => editZone(zone)}
                        size="small"
                      >
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete Zone">
                      <IconButton 
                        edge="end" 
                        onClick={() => deleteZone(zone._id)}
                        size="small"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
            
            {zones.length === 0 && (
              <Typography variant="body2" color="textSecondary" align="center" sx={{ mt: 2 }}>
                No zones defined. Click "Draw Zone" to create one.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
      
      {/* Zone Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editMode ? 'Edit Zone' : 'New Zone'}
        </DialogTitle>
        <DialogContent>
          <TextField
            margin="dense"
            name="name"
            label="Zone Name"
            fullWidth
            value={zoneForm.name}
            onChange={handleFormChange}
          />
          
          <TextField
            margin="dense"
            name="description"
            label="Description"
            fullWidth
            multiline
            rows={2}
            value={zoneForm.description}
            onChange={handleFormChange}
          />
          
          <Typography gutterBottom sx={{ mt: 2 }}>
            Detection Sensitivity: {zoneForm.sensitivity}
          </Typography>
          <Slider
            value={zoneForm.sensitivity}
            onChange={handleSensitivityChange}
            min={0}
            max={1}
            step={0.05}
            valueLabelDisplay="auto"
          />
          
          <Box sx={{ mt: 2 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={zoneForm.isActive}
                  onChange={handleFormChange}
                  name="isActive"
                />
              }
              label="Zone Active"
            />
          </Box>
          
          <Box sx={{ mt: 1 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={zoneForm.ignoreZone}
                  onChange={handleFormChange}
                  name="ignoreZone"
                />
              }
              label="Ignore Zone (exclude from detection)"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={saveZone} variant="contained" color="primary" sx={{ color: '#FFFFFF' }}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CameraZoneEditor; 