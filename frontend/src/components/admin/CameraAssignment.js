import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  Chip,
  Snackbar,
  Alert
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  Videocam as VideocamIcon,
  Person as PersonIcon
} from '@mui/icons-material';
import axios from 'axios';

const CameraAssignment = () => {
  const [users, setUsers] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    userId: '',
    cameraId: '',
    accessLevel: 'view'
  });
  
  // Notification state
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'success'
  });
  
  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Fetch data on component mount
  useEffect(() => {
    fetchData();
  }, []);

  // Fetch all necessary data
  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchUsers(),
        fetchCameras(),
        fetchAssignments()
      ]);
    } catch (error) {
      console.error('Error fetching data:', error);
      showNotification('Error loading data', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch users
  const fetchUsers = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/users', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
      throw error;
    }
  };

  // Fetch cameras
  const fetchCameras = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/cameras', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      setCameras(response.data);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      throw error;
    }
  };

  // Fetch camera assignments
  const fetchAssignments = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/admin/camera-assignments', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Process assignments into a flat array for easier display
      const processedAssignments = [];
      response.data.forEach(user => {
        if (user.cameraAssignments && user.cameraAssignments.length > 0) {
          user.cameraAssignments.forEach(assignment => {
            processedAssignments.push({
              userId: user._id,
              username: user.username,
              email: user.email,
              role: user.role,
              cameraId: assignment.camera?._id || assignment.camera,
              cameraName: assignment.camera?.name || 'Unknown Camera',
              cameraLocation: assignment.camera?.location || 'Unknown Location',
              accessLevel: assignment.accessLevel
            });
          });
        }
      });
      
      setAssignments(processedAssignments);
    } catch (error) {
      console.error('Error fetching camera assignments:', error);
      throw error;
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Open the assignment dialog
  const handleOpenDialog = () => {
    setFormData({
      userId: '',
      cameraId: '',
      accessLevel: 'view'
    });
    setOpenDialog(true);
  };

  // Close the assignment dialog
  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  // Create a new camera assignment
  const createAssignment = async () => {
    try {
      // Validate form
      if (!formData.userId || !formData.cameraId) {
        showNotification('Please select both a user and a camera', 'error');
        return;
      }
      
      setLoading(true);
      
      // Try the new endpoint first
      try {
        const response = await axios.post('http://localhost:5000/api/camera-management/assign', formData, {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        });
        
        showNotification('Camera assigned successfully', 'success');
        fetchAssignments();
        handleCloseDialog();
        return;
      } catch (error) {
        console.log('New endpoint failed, trying legacy endpoint');
        // If the new endpoint fails, try the legacy endpoint
        const response = await axios.post('http://localhost:5000/api/admin/camera-assignments', formData, {
          headers: {
            'x-auth-token': localStorage.getItem('token')
          }
        });
        
        showNotification('Camera assigned successfully', 'success');
        fetchAssignments();
        handleCloseDialog();
      }
    } catch (error) {
      console.error('Error creating assignment:', error);
      showNotification('Error assigning camera: ' + (error.response?.data?.msg || error.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Delete a camera assignment
  const deleteAssignment = async (userId, cameraId) => {
    if (!window.confirm('Are you sure you want to remove this camera assignment?')) {
      return;
    }
    
    try {
      setLoading(true);
      await axios.delete(`http://localhost:5000/api/admin/camera-assignments/${userId}/${cameraId}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('Camera assignment removed successfully', 'success');
      fetchAssignments();
    } catch (error) {
      console.error('Error deleting assignment:', error);
      showNotification('Error removing assignment: ' + (error.response?.data?.msg || error.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle pagination changes
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Show notification
  const showNotification = (message, severity = 'success') => {
    setNotification({
      open: true,
      message,
      severity
    });
  };

  // Close notification
  const handleCloseNotification = () => {
    setNotification({
      ...notification,
      open: false
    });
  };

  // Get access level display text and color
  const getAccessLevelDisplay = (level) => {
    switch (level) {
      case 'admin':
        return { text: 'Admin', color: 'error' };
      case 'manage':
        return { text: 'Manage', color: 'warning' };
      case 'view':
      default:
        return { text: 'View', color: 'success' };
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" component="h1">
          Camera Assignments
        </Typography>
        <Box>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<RefreshIcon />}
            onClick={fetchData}
            sx={{ mr: 1 }}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
          >
            Assign Camera
          </Button>
        </Box>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>User</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Camera</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Access Level</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && assignments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">Loading assignments...</TableCell>
              </TableRow>
            ) : assignments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">No camera assignments found</TableCell>
              </TableRow>
            ) : (
              (rowsPerPage > 0
                ? assignments.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : assignments
              ).map((assignment, index) => {
                const accessLevel = getAccessLevelDisplay(assignment.accessLevel);
                return (
                  <TableRow key={`${assignment.userId}-${assignment.cameraId}-${index}`}>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        <PersonIcon sx={{ mr: 1, fontSize: 16 }} />
                        {assignment.username}
                        <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
                          ({assignment.email})
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip 
                        size="small"
                        label={assignment.role.charAt(0).toUpperCase() + assignment.role.slice(1)}
                        color={assignment.role === 'admin' ? 'error' : 'primary'}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        <VideocamIcon sx={{ mr: 1, fontSize: 16 }} />
                        {assignment.cameraName}
                      </Box>
                    </TableCell>
                    <TableCell>{assignment.cameraLocation}</TableCell>
                    <TableCell>
                      <Chip 
                        size="small"
                        label={accessLevel.text}
                        color={accessLevel.color}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <IconButton 
                        size="small" 
                        color="error" 
                        onClick={() => deleteAssignment(assignment.userId, assignment.cameraId)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25, { label: 'All', value: -1 }]}
          component="div"
          count={assignments.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </TableContainer>

      {/* Assign Camera Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Camera to User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>User</InputLabel>
                <Select
                  name="userId"
                  value={formData.userId}
                  label="User"
                  onChange={handleInputChange}
                >
                  {users.map(user => (
                    <MenuItem key={user._id} value={user._id}>
                      {user.username} ({user.email}) - {user.role}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Camera</InputLabel>
                <Select
                  name="cameraId"
                  value={formData.cameraId}
                  label="Camera"
                  onChange={handleInputChange}
                >
                  {cameras.map(camera => (
                    <MenuItem key={camera._id} value={camera._id}>
                      {camera.name} - {camera.location}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Access Level</InputLabel>
                <Select
                  name="accessLevel"
                  value={formData.accessLevel}
                  label="Access Level"
                  onChange={handleInputChange}
                >
                  <MenuItem value="view">View Only</MenuItem>
                  <MenuItem value="manage">Manage</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            onClick={createAssignment}
            variant="contained"
            color="primary"
            disabled={loading || !formData.userId || !formData.cameraId}
          >
            {loading ? 'Assigning...' : 'Assign Camera'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Notification Snackbar */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseNotification} 
          severity={notification.severity} 
          sx={{ width: '100%' }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CameraAssignment; 