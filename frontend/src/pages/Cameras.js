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
  Alert
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon, Edit as EditIcon } from '@mui/icons-material';

const Cameras = () => {
  const [cameras, setCameras] = useState([]);
  const [open, setOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    ipAddress: '',
    status: 'active'
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchCameras();
  }, []);

  const fetchCameras = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/cameras');
      const data = await response.json();
      setCameras(data);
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
      setFormData(camera);
    } else {
      setEditingCamera(null);
      setFormData({
        name: '',
        location: '',
        ipAddress: '',
        status: 'active'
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
      status: 'active'
    });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = editingCamera
        ? `http://localhost:5000/api/cameras/${editingCamera._id}`
        : 'http://localhost:5000/api/cameras';
      
      const method = editingCamera ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error('Failed to save camera');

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
      const response = await fetch(`http://localhost:5000/api/cameras/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete camera');

      setSnackbar({
        open: true,
        message: 'Camera deleted successfully',
        severity: 'success'
      });
      
      fetchCameras();
    } catch (error) {
      console.error('Error deleting camera:', error);
      setSnackbar({
        open: true,
        message: 'Failed to delete camera',
        severity: 'error'
      });
    }
  };

  return (
    <Box sx={{ p: 3 }}>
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
                <Typography color="textSecondary">
                  Status: {camera.status}
                </Typography>
              </CardContent>
              <CardActions>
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

      <Dialog open={open} onClose={handleClose}>
        <DialogTitle>
          {editingCamera ? 'Edit Camera' : 'Add New Camera'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <TextField
              autoFocus
              margin="dense"
              name="name"
              label="Camera Name"
              type="text"
              fullWidth
              value={formData.name}
              onChange={handleChange}
              required
            />
            <TextField
              margin="dense"
              name="location"
              label="Location"
              type="text"
              fullWidth
              value={formData.location}
              onChange={handleChange}
              required
            />
            <TextField
              margin="dense"
              name="ipAddress"
              label="IP Address"
              type="text"
              fullWidth
              value={formData.ipAddress}
              onChange={handleChange}
              required
            />
            <TextField
              margin="dense"
              name="status"
              label="Status"
              type="text"
              fullWidth
              value={formData.status}
              onChange={handleChange}
              required
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary">
              {editingCamera ? 'Update' : 'Add'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Cameras; 