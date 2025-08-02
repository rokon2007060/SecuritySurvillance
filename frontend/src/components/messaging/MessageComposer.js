import React, { useState, useEffect, useContext } from 'react';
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
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  AttachFile as AttachFileIcon,
  Delete as DeleteIcon,
  Person as PersonIcon,
  Send as SendIcon,
  Close as CloseIcon
} from '@mui/icons-material';
import { UserContext } from '../../contexts/UserContext';
import messagingService from '../../services/messagingService';

const MessageComposer = ({ open, onClose, onSend, replyToMessage = null }) => {
  const { user } = useContext(UserContext);
  const [formData, setFormData] = useState({
    subject: '',
    content: '',
    messageType: 'text',
    priority: 'normal',
    recipients: [],
    requiresAcknowledgment: false,
    isUrgent: false
  });
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load available users when component mounts
  useEffect(() => {
    if (open) {
      loadAvailableUsers();
      if (replyToMessage) {
        setupReply(replyToMessage);
      } else {
        resetForm();
      }
    }
  }, [open, replyToMessage]);

  const loadAvailableUsers = async () => {
    try {
      const response = await messagingService.getAvailableUsers();
      setAvailableUsers(response.data);
    } catch (error) {
      console.error('Error loading available users:', error);
      setError('Failed to load available users');
    }
  };

  const setupReply = (originalMessage) => {
    setFormData({
      subject: originalMessage.subject.startsWith('Re: ') ? 
        originalMessage.subject : 
        `Re: ${originalMessage.subject}`,
      content: `\n\n--- Original Message ---\nFrom: ${originalMessage.sender?.username || 'System'}\nDate: ${new Date(originalMessage.sentAt).toLocaleString()}\nSubject: ${originalMessage.subject}\n\n${originalMessage.content}`,
      messageType: 'text',
      priority: 'normal',
      recipients: originalMessage.sender ? [originalMessage.sender._id] : [],
      requiresAcknowledgment: false,
      isUrgent: false
    });
  };

  const resetForm = () => {
    setFormData({
      subject: '',
      content: '',
      messageType: 'text',
      priority: 'normal',
      recipients: [],
      requiresAcknowledgment: false,
      isUrgent: false
    });
    setSelectedFiles([]);
    setError('');
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleRecipientChange = (event) => {
    const value = event.target.value;
    setFormData(prev => ({
      ...prev,
      recipients: typeof value === 'string' ? value.split(',') : value
    }));
  };

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files);
    const maxFileSize = 50 * 1024 * 1024; // 50MB
    const maxFiles = 5;

    // Check file count
    if (selectedFiles.length + files.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed`);
      return;
    }

    // Check file sizes
    const oversizedFiles = files.filter(file => file.size > maxFileSize);
    if (oversizedFiles.length > 0) {
      setError('One or more files exceed the 50MB limit');
      return;
    }

    setSelectedFiles(prev => [...prev, ...files]);
    setError('');
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const validateForm = () => {
    if (!formData.subject.trim()) {
      setError('Subject is required');
      return false;
    }
    if (!formData.content.trim()) {
      setError('Message content is required');
      return false;
    }
    if (formData.recipients.length === 0) {
      setError('At least one recipient is required');
      return false;
    }
    return true;
  };

  const handleSend = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setError('');

    try {
      const messageData = {
        ...formData,
        // Add parent message ID for replies
        ...(replyToMessage && { parentMessageId: replyToMessage._id })
      };

      await messagingService.sendMessage(messageData, selectedFiles);
      
      if (onSend) {
        onSend();
      }
      
      onClose();
      resetForm();
    } catch (error) {
      console.error('Error sending message:', error);
      setError(error.response?.data?.message || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const canSendMessageType = (messageType) => {
    const userRole = user?.role;
    
    switch (messageType) {
      case 'emergency':
        return ['admin', 'security_officer', 'gatekeeper'].includes(userRole);
      case 'command':
        return ['admin', 'security_officer'].includes(userRole);
      case 'broadcast':
        return ['admin', 'security_officer'].includes(userRole);
      default:
        return userRole !== 'viewer';
    }
  };

  if (!user || user.role === 'viewer') {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Access Denied</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            Viewers can only acknowledge received messages. You cannot send messages.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">
            {replyToMessage ? 'Reply to Message' : 'Compose New Message'}
          </Typography>
          <IconButton onClick={handleClose}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2}>
          {/* Recipients */}
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Recipients</InputLabel>
              <Select
                multiple
                value={formData.recipients}
                onChange={handleRecipientChange}
                label="Recipients"
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((userId) => {
                      const user = availableUsers.find(u => u._id === userId);
                      return (
                        <Chip
                          key={userId}
                          label={user ? `${user.username} (${user.role})` : userId}
                          size="small"
                          icon={<PersonIcon />}
                        />
                      );
                    })}
                  </Box>
                )}
              >
                {availableUsers.map((user) => (
                  <MenuItem key={user._id} value={user._id}>
                    <Box>
                      <Typography variant="body1">{user.username}</Typography>
                      <Typography variant="caption" color="textSecondary">
                        {user.firstName} {user.lastName} ({user.role})
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Message Type and Priority */}
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel>Message Type</InputLabel>
              <Select
                value={formData.messageType}
                onChange={(e) => handleInputChange('messageType', e.target.value)}
                label="Message Type"
              >
                <MenuItem value="text">Text Message</MenuItem>
                {canSendMessageType('alert') && (
                  <MenuItem value="alert">Alert</MenuItem>
                )}
                {canSendMessageType('emergency') && (
                  <MenuItem value="emergency">Emergency</MenuItem>
                )}
                {canSendMessageType('command') && (
                  <MenuItem value="command">Command</MenuItem>
                )}
                <MenuItem value="incident_report">Incident Report</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6}>
            <FormControl fullWidth>
              <InputLabel>Priority</InputLabel>
              <Select
                value={formData.priority}
                onChange={(e) => handleInputChange('priority', e.target.value)}
                label="Priority"
              >
                <MenuItem value="low">Low</MenuItem>
                <MenuItem value="normal">Normal</MenuItem>
                <MenuItem value="high">High</MenuItem>
                <MenuItem value="critical">Critical</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {/* Subject */}
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Subject"
              value={formData.subject}
              onChange={(e) => handleInputChange('subject', e.target.value)}
              required
            />
          </Grid>

          {/* Message Content */}
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Message Content"
              value={formData.content}
              onChange={(e) => handleInputChange('content', e.target.value)}
              multiline
              rows={6}
              required
              placeholder="Type your message here..."
            />
          </Grid>

          {/* Options */}
          <Grid item xs={12}>
            <Box display="flex" gap={2} alignItems="center">
              <FormControl>
                <Button
                  variant={formData.requiresAcknowledgment ? "contained" : "outlined"}
                  size="small"
                  onClick={() => handleInputChange('requiresAcknowledgment', !formData.requiresAcknowledgment)}
                >
                  Requires Acknowledgment
                </Button>
              </FormControl>

              <FormControl>
                <Button
                  variant={formData.isUrgent ? "contained" : "outlined"}
                  size="small"
                  color="warning"
                  onClick={() => handleInputChange('isUrgent', !formData.isUrgent)}
                >
                  Mark as Urgent
                </Button>
              </FormControl>
            </Box>
          </Grid>

          {/* File Attachments */}
          <Grid item xs={12}>
            <Box>
              <input
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
                style={{ display: 'none' }}
                id="file-upload"
                type="file"
                multiple
                onChange={handleFileSelect}
              />
              <label htmlFor="file-upload">
                <Button
                  variant="outlined"
                  component="span"
                  startIcon={<AttachFileIcon />}
                  disabled={selectedFiles.length >= 5}
                >
                  Attach Files ({selectedFiles.length}/5)
                </Button>
              </label>
            </Box>

            {/* Selected Files */}
            {selectedFiles.length > 0 && (
              <Box mt={2}>
                <Typography variant="subtitle2" gutterBottom>
                  Selected Files:
                </Typography>
                <List dense>
                  {selectedFiles.map((file, index) => (
                    <ListItem key={index} divider>
                      <ListItemText
                        primary={file.name}
                        secondary={`${formatFileSize(file.size)} • ${file.type}`}
                      />
                      <ListItemSecondaryAction>
                        <IconButton
                          edge="end"
                          aria-label="delete"
                          onClick={() => removeFile(index)}
                          size="small"
                        >
                          <DeleteIcon />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>
              </Box>
            )}
          </Grid>
        </Grid>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleSend}
          variant="contained"
          startIcon={loading ? <CircularProgress size={20} /> : <SendIcon />}
          disabled={loading}
        >
          {loading ? 'Sending...' : 'Send Message'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MessageComposer; 