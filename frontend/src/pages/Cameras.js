import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardActions,
  Typography,
  Grid,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Snackbar,
  Alert,
  Tabs,
  Tab,
  Paper
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon, Edit as EditIcon, Videocam as VideocamIcon } from '@mui/icons-material';
import axios from 'axios';
import WebcamProcessor from '../components/WebcamProcessor';
import PTZControls from '../components/PTZControls';
import CameraZoneEditor from '../components/CameraZoneEditor';

// TabPanel component for tab content
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`camera-tabpanel-${index}`}
      aria-labelledby={`camera-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

const Cameras = () => {
  const [cameras, setCameras] = useState([]);
  const [open, setOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    ipAddress: '',
    status: 'active',
    type: 'fixed', // 'fixed' or 'ptz'
    settings: {
      ptz: {
        autoTrack: false,
        presets: []
      },
      zones: []
    }
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'detail'

  useEffect(() => {
    fetchCameras();
  }, []);

  const fetchCameras = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/cameras', {
        headers: {
          'x-auth-token': token
        }
      });
      setCameras(response.data);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      setSnackbar({
        open: true,
        message: 'Failed to fetch cameras',
        severity: 'error'
      });
    }
  };

  const handleOpen = (camera = null) => {
    if (camera) {
      setEditingCamera(camera);
      setFormData({
        ...camera,
        type: camera.type || 'fixed',
        settings: camera.settings || {
          ptz: {
            autoTrack: false,
            presets: []
          },
          zones: []
        }
      });
    } else {
      setEditingCamera(null);
      setFormData({
        name: '',
        location: '',
        ipAddress: '',
        status: 'active',
        type: 'fixed',
        settings: {
          ptz: {
            autoTrack: false,
            presets: []
          },
          zones: []
        }
      });
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingCamera(null);
    setFormData({
      name: '',
      location: '',
      ipAddress: '',
      status: 'active',
      type: 'fixed',
      settings: {
        ptz: {
          autoTrack: false,
          presets: []
        },
        zones: []
      }
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      // Handle nested properties
      const [parent, child] = name.split('.');
      setFormData({
        ...formData,
        [parent]: {
          ...formData[parent],
          [child]: value
        }
      });
    } else {
    setFormData({
      ...formData,
        [name]: value
    });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = editingCamera
        ? `http://localhost:5000/api/cameras/${editingCamera._id}`
        : 'http://localhost:5000/api/cameras';
      
      const method = editingCamera ? 'PUT' : 'POST';
      const token = localStorage.getItem('token');
      
      await axios({
        method,
        url,
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        data: formData
      });

      setSnackbar({
        open: true,
        message: `Camera ${editingCamera ? 'updated' : 'added'} successfully`,
        severity: 'success'
      });
      
      handleClose();
      fetchCameras();
    } catch (error) {
      console.error('Error saving camera:', error);
      setSnackbar({
        open: true,
        message: 'Failed to save camera',
        severity: 'error'
      });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this camera?')) return;

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/cameras/${id}`, {
        headers: {
          'x-auth-token': token
        }
      });

      setSnackbar({
        open: true,
        message: 'Camera deleted successfully',
        severity: 'success'
      });
      
      fetchCameras();
      
      if (selectedCamera && selectedCamera._id === id) {
        setSelectedCamera(null);
        setViewMode('list');
      }
    } catch (error) {
      console.error('Error deleting camera:', error);
      setSnackbar({
        open: true,
        message: 'Failed to delete camera',
        severity: 'error'
      });
    }
  };
  
  const handleCameraSelect = (camera) => {
    setSelectedCamera(camera);
    setViewMode('detail');
    setTabValue(0);
  };
  
  const handleBackToList = () => {
    setSelectedCamera(null);
    setViewMode('list');
  };
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleZonesUpdated = async (updatedZones) => {
    try {
      if (!selectedCamera) return;
      
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/cameras/${selectedCamera._id}`, {
        settings: {
          ...selectedCamera.settings,
          zones: updatedZones
        }
      }, {
        headers: {
          'x-auth-token': token
        }
      });
      
      // Update the selected camera in state
      setSelectedCamera({
        ...selectedCamera,
        settings: {
          ...selectedCamera.settings,
          zones: updatedZones
        }
      });
      
      setSnackbar({
        open: true,
        message: 'Camera zones updated successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error updating camera zones:', error);
      setSnackbar({
        open: true,
        message: 'Failed to update camera zones',
        severity: 'error'
      });
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      {viewMode === 'list' ? (
        <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4">Camera Management</Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={() => handleOpen()}
        >
          Add Camera
        </Button>
      </Box>

      <Grid container spacing={3}>
        {cameras.map((camera) => (
          <Grid item xs={12} sm={6} md={4} key={camera._id}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  {camera.name}
                </Typography>
                <Typography color="textSecondary" gutterBottom>
                  Location: {camera.location}
                </Typography>
                <Typography color="textSecondary" gutterBottom>
                  IP Address: {camera.ipAddress}
                </Typography>
                    <Typography color="textSecondary" gutterBottom>
                      Type: {camera.type === 'ptz' ? 'PTZ Camera' : 'Fixed Camera'}
                    </Typography>
                <Typography color="textSecondary">
                  Status: {camera.status}
                </Typography>
              </CardContent>
              <CardActions>
                    <Button
                      startIcon={<VideocamIcon />}
                      onClick={() => handleCameraSelect(camera)}
                    >
                      View
                    </Button>
                <IconButton
                  color="primary"
                  onClick={() => handleOpen(camera)}
                >
                  <EditIcon />
                </IconButton>
                <IconButton
                  color="error"
                  onClick={() => handleDelete(camera._id)}
                >
                  <DeleteIcon />
                </IconButton>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>
        </>
      ) : (
        // Camera detail view
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
            <Box>
              <Button variant="outlined" onClick={handleBackToList} sx={{ mr: 2 }}>
                Back to List
              </Button>
              <Typography variant="h4" component="span">
                {selectedCamera.name} - {selectedCamera.location}
              </Typography>
            </Box>
            <Box>
              <Button
                variant="outlined"
                color="primary"
                onClick={() => handleOpen(selectedCamera)}
                sx={{ mr: 2 }}
              >
                Edit
              </Button>
              <Button
                variant="outlined"
                color="error"
                onClick={() => handleDelete(selectedCamera._id)}
              >
                Delete
              </Button>
            </Box>
          </Box>
          
          <Paper sx={{ mb: 3 }}>
            <Tabs value={tabValue} onChange={handleTabChange} centered>
              <Tab label="Live View" />
              {selectedCamera.type === 'ptz' && <Tab label="PTZ Controls" />}
              <Tab label="Zone Editor" />
            </Tabs>
          </Paper>
          
          <TabPanel value={tabValue} index={0}>
            <WebcamProcessor 
              cameraId={selectedCamera._id}
              type={selectedCamera.ipAddress ? 'ip' : 'webcam'}
              ipAddress={selectedCamera.ipAddress}
              cameraLocation={selectedCamera.location}
            />
          </TabPanel>
          
          {selectedCamera.type === 'ptz' && (
            <TabPanel value={tabValue} index={1}>
              <PTZControls 
                cameraId={selectedCamera._id}
                onError={(message) => setSnackbar({
                  open: true,
                  message,
                  severity: 'error'
                })}
              />
            </TabPanel>
          )}
          
          <TabPanel value={tabValue} index={selectedCamera.type === 'ptz' ? 2 : 1}>
            <CameraZoneEditor 
              cameraId={selectedCamera._id}
              onZonesUpdated={handleZonesUpdated}
            />
          </TabPanel>
        </>
      )}

      {/* Camera Form Dialog */}
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editingCamera ? 'Edit Camera' : 'Add Camera'}</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <TextField
              name="name"
              label="Camera Name"
              value={formData.name}
              onChange={handleChange}
              fullWidth
              margin="normal"
              required
            />
            <TextField
              name="location"
              label="Location"
              value={formData.location}
              onChange={handleChange}
              fullWidth
              margin="normal"
              required
            />
            <TextField
              name="ipAddress"
              label="IP Address"
              value={formData.ipAddress}
              onChange={handleChange}
              fullWidth
              margin="normal"
              helperText="Leave empty for local webcam"
            />
            <TextField
              select
              name="status"
              label="Status"
              value={formData.status}
              onChange={handleChange}
              fullWidth
              margin="normal"
              SelectProps={{
                native: true,
              }}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="maintenance">Maintenance</option>
            </TextField>
            <TextField
              select
              name="type"
              label="Camera Type"
              value={formData.type}
              onChange={handleChange}
              fullWidth
              margin="normal"
              SelectProps={{
                native: true,
              }}
            >
              <option value="fixed">Fixed Camera</option>
              <option value="ptz">PTZ Camera</option>
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary">
              Save
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Cameras; 