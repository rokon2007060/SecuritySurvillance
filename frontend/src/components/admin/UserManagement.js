import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormGroup,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Chip,
  Snackbar,
  Alert
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Refresh as RefreshIcon,
  VpnKey as VpnKeyIcon,
  FilterList as FilterListIcon
} from '@mui/icons-material';
import axios from 'axios';

const UserManagement = () => {
  // State
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Dialog states
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [openResetPasswordDialog, setOpenResetPasswordDialog] = useState(false);
  const [openFilterDialog, setOpenFilterDialog] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'viewer',
    firstName: '',
    lastName: '',
    phone: '',
    status: 'active',
    notifications: {
      email: true,
      sms: false,
      push: true
    },
    preferences: {
      alertMinSeverity: 'medium',
      language: 'en',
      theme: 'system'
    }
  });
  
  // Reset password state
  const [resetPasswordData, setResetPasswordData] = useState({
    userId: '',
    username: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  
  // Filter state
  const [filters, setFilters] = useState({
    role: '',
    status: '',
    sortBy: 'createdAt',
    sortOrder: 'desc'
  });
  
  // Selected user for edit/delete
  const [selectedUser, setSelectedUser] = useState(null);
  
  // Pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  
  // Notification state
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'success'
  });

  // Fetch users on initial load and when filters change
  useEffect(() => {
    fetchUsers();
  }, [filters]);

  // Fetch users from the API
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Build query parameters
      let queryParams = new URLSearchParams();
      if (filters.role) queryParams.append('role', filters.role);
      if (filters.status) queryParams.append('status', filters.status);
      if (filters.sortBy) {
        queryParams.append('sortBy', filters.sortBy);
        queryParams.append('order', filters.sortOrder);
      }
      
      const response = await axios.get(`/api/user-management?${queryParams}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      setUsers(response.data.data);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError('Error fetching users. Please try again later.');
      showNotification('Error fetching users: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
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

  // Handle nested form input changes (notifications, preferences)
  const handleNestedInputChange = (category, name, value) => {
    setFormData({
      ...formData,
      [category]: {
        ...formData[category],
        [name]: value
      }
    });
  };

  // Handle reset password input changes
  const handleResetPasswordChange = (e) => {
    const { name, value } = e.target;
    setResetPasswordData({
      ...resetPasswordData,
      [name]: value
    });
  };

  // Handle filter changes
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters({
      ...filters,
      [name]: value
    });
  };
  
  // Reset filters
  const resetFilters = () => {
    setFilters({
      role: '',
      status: '',
      sortBy: 'createdAt',
      sortOrder: 'desc'
    });
    setOpenFilterDialog(false);
  };

  // Handle pagination changes
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Create a new user
  const createUser = async () => {
    try {
      // Validate form
      if (!formData.username || !formData.email || !formData.password) {
        showNotification('Username, email, and password are required', 'error');
        return;
      }
      
      if (formData.password !== formData.confirmPassword) {
        showNotification('Passwords do not match', 'error');
        return;
      }
      
      setLoading(true);
      const response = await axios.post('/api/user-management', formData, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('User created successfully', 'success');
      fetchUsers();
      setOpenAddDialog(false);
      resetFormData();
    } catch (err) {
      console.error('Error creating user:', err);
      showNotification('Error creating user: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Update an existing user
  const updateUser = async () => {
    try {
      if (!selectedUser) return;
      
      setLoading(true);
      
      // Remove password from update data
      const updateData = { ...formData };
      delete updateData.password;
      delete updateData.confirmPassword;
      
      const response = await axios.put(`/api/user-management/${selectedUser._id}`, updateData, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('User updated successfully', 'success');
      fetchUsers();
      setOpenEditDialog(false);
    } catch (err) {
      console.error('Error updating user:', err);
      showNotification('Error updating user: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Delete a user
  const deleteUser = async () => {
    try {
      if (!selectedUser) return;
      
      setLoading(true);
      const response = await axios.delete(`/api/user-management/${selectedUser._id}`, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('User deleted successfully', 'success');
      fetchUsers();
      setOpenDeleteDialog(false);
      setSelectedUser(null);
    } catch (err) {
      console.error('Error deleting user:', err);
      showNotification('Error deleting user: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Reset a user's password
  const resetPassword = async () => {
    try {
      if (!resetPasswordData.userId) return;
      
      // Validate passwords
      if (!resetPasswordData.newPassword) {
        showNotification('New password is required', 'error');
        return;
      }
      
      if (resetPasswordData.newPassword !== resetPasswordData.confirmNewPassword) {
        showNotification('Passwords do not match', 'error');
        return;
      }
      
      setLoading(true);
      const response = await axios.put(`/api/user-management/${resetPasswordData.userId}/reset-password`, {
        newPassword: resetPasswordData.newPassword
      }, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showNotification('Password reset successfully', 'success');
      setOpenResetPasswordDialog(false);
      resetResetPasswordData();
    } catch (err) {
      console.error('Error resetting password:', err);
      showNotification('Error resetting password: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Reset form data
  const resetFormData = () => {
    setFormData({
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'viewer',
      firstName: '',
      lastName: '',
      phone: '',
      status: 'active',
      notifications: {
        email: true,
        sms: false,
        push: true
      },
      preferences: {
        alertMinSeverity: 'medium',
        language: 'en',
        theme: 'system'
      }
    });
  };

  // Reset reset password data
  const resetResetPasswordData = () => {
    setResetPasswordData({
      userId: '',
      username: '',
      newPassword: '',
      confirmNewPassword: ''
    });
  };

  // Open the edit dialog and populate form data
  const handleEditUser = (user) => {
    setSelectedUser(user);
    setFormData({
      username: user.username,
      email: user.email,
      role: user.role,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      status: user.status,
      notifications: {
        email: user.notifications?.email ?? true,
        sms: user.notifications?.sms ?? false,
        push: user.notifications?.push ?? true
      },
      preferences: {
        alertMinSeverity: user.preferences?.alertMinSeverity || 'medium',
        language: user.preferences?.language || 'en',
        theme: user.preferences?.theme || 'system'
      }
    });
    setOpenEditDialog(true);
  };

  // Open the delete dialog
  const handleDeleteUser = (user) => {
    setSelectedUser(user);
    setOpenDeleteDialog(true);
  };

  // Open the reset password dialog
  const handleResetUserPassword = (user) => {
    setResetPasswordData({
      userId: user._id,
      username: user.username,
      newPassword: '',
      confirmNewPassword: ''
    });
    setOpenResetPasswordDialog(true);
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

  // Get status chip color
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'default';
      case 'suspended': return 'error';
      default: return 'default';
    }
  };

  // Get role display name
  const getRoleDisplayName = (role) => {
    switch (role) {
      case 'admin': return 'Admin';
      case 'security_officer': return 'Security Officer';
      case 'gatekeeper': return 'Gatekeeper';
      case 'operator': return 'Operator';
      case 'viewer': return 'Viewer';
      default: return role;
    }
  };

  // Get role chip color
  const getRoleColor = (role) => {
    switch (role) {
      case 'admin': return 'error';
      case 'security_officer': return 'warning';
      case 'gatekeeper': return 'info';
      case 'operator': return 'primary';
      case 'viewer': return 'default';
      default: return 'default';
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
        {/* Enhanced Header */}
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
              User Management
            </Typography>
            <Typography 
              variant="subtitle1" 
              color="text.secondary"
              sx={{ 
                fontWeight: 500,
                opacity: 0.8
              }}
            >
              Manage system users and permissions
            </Typography>
          </Box>
          
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<FilterListIcon />}
              onClick={() => setOpenFilterDialog(true)}
              sx={{
                borderColor: '#3182ce',
                color: '#3182ce',
                '&:hover': {
                  borderColor: '#2d5a87',
                  backgroundColor: 'rgba(49, 130, 206, 0.08)',
                }
              }}
            >
              Filters
            </Button>
            
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={fetchUsers}
              sx={{
                borderColor: '#e53e3e',
                color: '#e53e3e',
                '&:hover': {
                  borderColor: '#c53030',
                  backgroundColor: 'rgba(229, 62, 62, 0.08)',
                }
              }}
            >
              Refresh
            </Button>
            
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setOpenAddDialog(true)}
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
              Add User
            </Button>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(rowsPerPage > 0
                ? users.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                : users
              ).map((user) => (
                <TableRow key={user._id}>
                  <TableCell>{user.username}</TableCell>
                  <TableCell>
                    {user.firstName && user.lastName
                      ? `${user.firstName} ${user.lastName}`
                      : '-'}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Chip 
                      size="small"
                      label={getRoleDisplayName(user.role)} 
                      color={getRoleColor(user.role)}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip 
                      size="small"
                      label={user.status.charAt(0).toUpperCase() + user.status.slice(1)} 
                      color={getStatusColor(user.status)}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Reset Password">
                      <IconButton size="small" onClick={() => handleResetUserPassword(user)}>
                        <VpnKeyIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit User">
                      <IconButton size="small" onClick={() => handleEditUser(user)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete User">
                      <IconButton 
                        size="small" 
                        color="error" 
                        onClick={() => handleDeleteUser(user)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            rowsPerPageOptions={[5, 10, 25, { label: 'All', value: -1 }]}
            component="div"
            count={users.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </TableContainer>
      </Paper>

      {/* Add User Dialog */}
      <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add New User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  name="role"
                  value={formData.role}
                  label="Role"
                  onChange={handleInputChange}
                >
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="security_officer">Security Officer</MenuItem>
                  <MenuItem value="gatekeeper">Gatekeeper</MenuItem>
                  <MenuItem value="operator">Operator</MenuItem>
                  <MenuItem value="viewer">Viewer</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={formData.status}
                  label="Status"
                  onChange={handleInputChange}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="suspended">Suspended</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="First Name"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Last Name"
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone Number"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                Notification Preferences
              </Typography>
              <FormGroup row>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.email}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'email', e.target.checked
                      )}
                      name="email"
                    />
                  }
                  label="Email"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.sms}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'sms', e.target.checked
                      )}
                      name="sms"
                    />
                  }
                  label="SMS"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.push}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'push', e.target.checked
                      )}
                      name="push"
                    />
                  }
                  label="Push"
                />
              </FormGroup>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAddDialog(false)}>Cancel</Button>
          <Button
            onClick={createUser}
            variant="contained"
            color="primary"
            disabled={loading}
            sx={{ color: '#FFFFFF' }}
          >
            {loading ? 'Creating...' : 'Create User'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Edit User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  name="role"
                  value={formData.role}
                  label="Role"
                  onChange={handleInputChange}
                >
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="security_officer">Security Officer</MenuItem>
                  <MenuItem value="gatekeeper">Gatekeeper</MenuItem>
                  <MenuItem value="operator">Operator</MenuItem>
                  <MenuItem value="viewer">Viewer</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={formData.status}
                  label="Status"
                  onChange={handleInputChange}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="suspended">Suspended</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="First Name"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Last Name"
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone Number"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                Notification Preferences
              </Typography>
              <FormGroup row>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.email}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'email', e.target.checked
                      )}
                      name="email"
                    />
                  }
                  label="Email"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.sms}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'sms', e.target.checked
                      )}
                      name="sms"
                    />
                  }
                  label="SMS"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.notifications.push}
                      onChange={(e) => handleNestedInputChange(
                        'notifications', 'push', e.target.checked
                      )}
                      name="push"
                    />
                  }
                  label="Push"
                />
              </FormGroup>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEditDialog(false)}>Cancel</Button>
          <Button
            onClick={updateUser}
            variant="contained"
            color="primary"
            disabled={loading}
            sx={{ color: '#FFFFFF' }}
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete User Dialog */}
      <Dialog open={openDeleteDialog} onClose={() => setOpenDeleteDialog(false)}>
        <DialogTitle>Delete User</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete user <strong>{selectedUser?.username}</strong>?
            This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDeleteDialog(false)}>Cancel</Button>
          <Button
            onClick={deleteUser}
            variant="contained"
            color="error"
            disabled={loading}
            sx={{ color: '#FFFFFF' }}
          >
            {loading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={openResetPasswordDialog} onClose={() => setOpenResetPasswordDialog(false)}>
        <DialogTitle>Reset Password</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Reset password for user <strong>{resetPasswordData.username}</strong>. The user will be required 
            to change their password on next login.
          </DialogContentText>
          <TextField
            margin="dense"
            label="New Password"
            name="newPassword"
            type="password"
            fullWidth
            value={resetPasswordData.newPassword}
            onChange={handleResetPasswordChange}
            required
            sx={{ mt: 2 }}
          />
          <TextField
            margin="dense"
            label="Confirm New Password"
            name="confirmNewPassword"
            type="password"
            fullWidth
            value={resetPasswordData.confirmNewPassword}
            onChange={handleResetPasswordChange}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenResetPasswordDialog(false)}>Cancel</Button>
          <Button
            onClick={resetPassword}
            variant="contained"
            color="primary"
            disabled={loading}
            sx={{ color: '#FFFFFF' }}
          >
            {loading ? 'Resetting...' : 'Reset Password'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Filter Dialog */}
      <Dialog open={openFilterDialog} onClose={() => setOpenFilterDialog(false)}>
        <DialogTitle>Filter Users</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Role</InputLabel>
                <Select
                  name="role"
                  value={filters.role}
                  label="Role"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="">All Roles</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="security_officer">Security Officer</MenuItem>
                  <MenuItem value="gatekeeper">Gatekeeper</MenuItem>
                  <MenuItem value="operator">Operator</MenuItem>
                  <MenuItem value="viewer">Viewer</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={filters.status}
                  label="Status"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="">All Statuses</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="inactive">Inactive</MenuItem>
                  <MenuItem value="suspended">Suspended</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Sort By</InputLabel>
                <Select
                  name="sortBy"
                  value={filters.sortBy}
                  label="Sort By"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="username">Username</MenuItem>
                  <MenuItem value="createdAt">Date Created</MenuItem>
                  <MenuItem value="role">Role</MenuItem>
                  <MenuItem value="status">Status</MenuItem>
                  <MenuItem value="lastLogin">Last Login</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Sort Order</InputLabel>
                <Select
                  name="sortOrder"
                  value={filters.sortOrder}
                  label="Sort Order"
                  onChange={handleFilterChange}
                >
                  <MenuItem value="asc">Ascending</MenuItem>
                  <MenuItem value="desc">Descending</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={resetFilters}>Reset Filters</Button>
          <Button 
            onClick={() => setOpenFilterDialog(false)}
            variant="contained"
            color="primary"
            sx={{ color: '#FFFFFF' }}
          >
            Apply Filters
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
    </Container>
  );
};

export default UserManagement; 