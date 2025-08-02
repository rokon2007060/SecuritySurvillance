import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Box,
  Typography,
  Alert
} from '@mui/material';
import { Announcement as CampaignIcon } from '@mui/icons-material';

const BroadcastDialog = ({ open, onClose, onSend }) => {
  const [formData, setFormData] = useState({
    content: '',
    priority: 'high',
    messageType: 'alert',
    recipientRoles: ['admin', 'security_officer', 'gatekeeper', 'operator']
  });
  const [error, setError] = useState('');

  const roleOptions = [
    { value: 'admin', label: 'Administrators' },
    { value: 'security_officer', label: 'Security Officers' },
    { value: 'gatekeeper', label: 'Gatekeepers' },
    { value: 'operator', label: 'Operators' },
    { value: 'viewer', label: 'Viewers' }
  ];

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSend = () => {
    if (!formData.content.trim()) {
      setError('Broadcast message is required');
      return;
    }

    if (formData.recipientRoles.length === 0) {
      setError('Please select at least one recipient role');
      return;
    }

    onSend(formData);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      content: '',
      priority: 'high',
      messageType: 'alert',
      recipientRoles: ['admin', 'security_officer', 'gatekeeper', 'operator']
    });
    setError('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <CampaignIcon color="warning" />
          <Typography variant="h6">
            Send Broadcast Alert
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          This will send an alert to all users in the selected roles.
        </Alert>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Recipient Roles */}
          <FormControl fullWidth>
            <InputLabel>Recipient Roles</InputLabel>
            <Select
              multiple
              value={formData.recipientRoles}
              onChange={(e) => handleInputChange('recipientRoles', e.target.value)}
              label="Recipient Roles"
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {selected.map((role) => {
                    const roleOption = roleOptions.find(opt => opt.value === role);
                    return (
                      <Chip
                        key={role}
                        label={roleOption?.label || role}
                        size="small"
                      />
                    );
                  })}
                </Box>
              )}
            >
              {roleOptions.map((role) => (
                <MenuItem key={role.value} value={role.value}>
                  {role.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Message Type and Priority */}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl sx={{ minWidth: 120 }}>
              <InputLabel>Message Type</InputLabel>
              <Select
                value={formData.messageType}
                onChange={(e) => handleInputChange('messageType', e.target.value)}
                label="Message Type"
              >
                <MenuItem value="alert">Alert</MenuItem>
                <MenuItem value="broadcast">Broadcast</MenuItem>
                <MenuItem value="command">Command</MenuItem>
              </Select>
            </FormControl>

            <FormControl sx={{ minWidth: 120 }}>
              <InputLabel>Priority</InputLabel>
              <Select
                value={formData.priority}
                onChange={(e) => handleInputChange('priority', e.target.value)}
                label="Priority"
              >
                <MenuItem value="normal">Normal</MenuItem>
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="critical">Critical</MenuItem>
              </Select>
            </FormControl>
          </Box>

          {/* Message Content */}
          <TextField
            label="Broadcast Message"
            fullWidth
            multiline
            rows={4}
            variant="outlined"
            value={formData.content}
            onChange={(e) => handleInputChange('content', e.target.value)}
            placeholder="Enter your broadcast message..."
            required
          />
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>
          Cancel
        </Button>
        <Button 
          onClick={handleSend} 
          variant="contained" 
          color="warning"
          startIcon={<CampaignIcon />}
        >
          Send Broadcast
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BroadcastDialog; 