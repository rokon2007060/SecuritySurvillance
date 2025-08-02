import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Alert,
  Box
} from '@mui/material';
import { Warning as EmergencyIcon } from '@mui/icons-material';

const EmergencyAlertDialog = ({ open, onClose, onSend }) => {
  const [message, setMessage] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');

  const handleSend = () => {
    if (!message.trim()) {
      setError('Emergency message is required');
      return;
    }

    onSend(message, location);
    setMessage('');
    setLocation('');
    setError('');
  };

  const handleClose = () => {
    setMessage('');
    setLocation('');
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <EmergencyIcon color="error" />
          <Typography variant="h6" color="error">
            Send Emergency Alert
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          This will send an immediate alert to all users in the system. Use only for genuine emergencies.
        </Alert>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <TextField
          autoFocus
          margin="dense"
          label="Emergency Message"
          fullWidth
          multiline
          rows={3}
          variant="outlined"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe the emergency situation..."
          required
        />

        <TextField
          margin="dense"
          label="Location (Optional)"
          fullWidth
          variant="outlined"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Where is the emergency occurring?"
          sx={{ mt: 2 }}
        />
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>
          Cancel
        </Button>
        <Button 
          onClick={handleSend} 
          variant="contained" 
          color="error"
          startIcon={<EmergencyIcon />}
        >
          Send Emergency Alert
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EmergencyAlertDialog; 