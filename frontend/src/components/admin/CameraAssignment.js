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
  Alert,
  Container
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
      
      // Handle different response structures
      let usersData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        usersData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        usersData = response.data;
      } else if (response.data && Array.isArray(response.data.users)) {
        // Nested users array
        usersData = response.data.users;
      } else {
        // Fallback to empty array
        usersData = [];
        console.warn('Unexpected users API response structure:', response.data);
      }
      
      // Ensure users is always an array
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (error) {
      console.error('Error fetching users:', error);
      // Set empty array on error to prevent crashes
      setUsers([]);
      throw error;
    }
  };

  // Fetch cameras
  const fetchCameras = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/camera-management', {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      // Handle different response structures
      let camerasData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        camerasData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        camerasData = response.data;
      } else if (response.data && Array.isArray(response.data.cameras)) {
        // Nested cameras array
        camerasData = response.data.cameras;
      } else {
        // Fallback to empty array
        camerasData = [];
        console.warn('Unexpected camera API response structure:', response.data);
      }
      
      // Ensure cameras is always an array
      setCameras(Array.isArray(camerasData) ? camerasData : []);
    } catch (error) {
      console.error('Error fetching cameras:', error);
      // Set empty array on error to prevent crashes
      setCameras([]);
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
      
      // Handle different response structures
      let assignmentsData = [];
      if (response.data && response.data.success && response.data.data) {
        // New API structure with success/data wrapper
        assignmentsData = response.data.data;
      } else if (Array.isArray(response.data)) {
        // Direct array response
        assignmentsData = response.data;
      } else if (response.data && Array.isArray(response.data.assignments)) {
        // Nested assignments array
        assignmentsData = response.data.assignments;
      } else {
        // Fallback to empty array
        assignmentsData = [];
        console.warn('Unexpected assignments API response structure:', response.data);
      }
      
      // Process assignments into a flat array for easier display
      const processedAssignments = [];
      if (Array.isArray(assignmentsData)) {
        assignmentsData.forEach(user => {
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
      }
      
      setAssignments(processedAssignments);
    } catch (error) {
      console.error('Error fetching camera assignments:', error);
      // Set empty array on error to prevent crashes
      setAssignments([]);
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
    <Container maxWidth={false}>
      <Paper sx={{ 
        p: 3, 
        background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
      }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
          <Box>
            <Typography 
              variant="h3" 
              component="h1"
              sx={{
                fontWeight: 700,
                background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                mb: 1
              }}
            >
              Camera Assignment
            </Typography>
            <Typography 
              variant="subtitle1" 
              color="text.secondary"
              sx={{ 
                fontWeight: 500,
                opacity: 0.8
              }}
            >
              Manage user access to camera feeds
            </Typography>
          </Box>
          
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={fetchData}
              sx={{
                borderColor: '#3182ce',
                color: '#3182ce',
                '&:hover': {
                  borderColor: '#2d5a87',
                  backgroundColor: 'rgba(49, 130, 206, 0.08)',
                }
              }}
            >
              Refresh
            </Button>
            
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleOpenDialog}
              sx={{
                background: 'linear-gradient(135deg, #1a365d 0%, #0f2444 100%)',
                color: '#FFFFFF',
                '&:hover': {
                  background: 'linear-gradient(135deg, #2d5a87 0%, #1a365d 100%)',
                  color: '#FFFFFF',
                  transform: 'translateY(-1px)',
                  boxShadow: '0 4px 12px rgba(26, 54, 93, 0.3)',
                }
              }}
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
              {loading && (!Array.isArray(assignments) || assignments.length === 0) ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">Loading assignments...</TableCell>
                </TableRow>
              ) : (!Array.isArray(assignments) || assignments.length === 0) ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">No camera assignments found</TableCell>
                </TableRow>
              ) : (
                (rowsPerPage > 0
                  ? (Array.isArray(assignments) ? assignments.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) : [])
                  : (Array.isArray(assignments) ? assignments : [])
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
                          color={assignment.role === 'admin' ? 'error' : 'secondary'}
                          // color={accessLevel.color}
                          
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
            count={Array.isArray(assignments) ? assignments.length : 0}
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
                    {Array.isArray(users) && users.map(user => (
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
                    {Array.isArray(cameras) && cameras.map(camera => (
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
              sx={{ color: '#FFFFFF' }}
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
      </Paper>
    </Container>
  );
};

export default CameraAssignment; 