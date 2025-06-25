import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  ListItemSecondaryAction,
  Avatar,
  Divider,
  Badge,
  Tabs,
  Tab,
  Button,
  IconButton,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormControlLabel,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  CircularProgress,
  useTheme
} from '@mui/material';
import {
  Send as SendIcon,
  Inbox as InboxIcon,
  Outbox as OutboxIcon,
  Refresh as RefreshIcon,
  Delete as DeleteIcon,
  Report as ReportIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Edit as EditIcon,
  Flag as FlagIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../contexts/UserContext';

const PRIORITY_COLORS = {
  normal: 'default',
  important: 'primary',
  urgent: 'warning',
  emergency: 'error'
};

const Messaging = () => {
  const theme = useTheme();
  const { user } = useUser();
  const [tab, setTab] = useState(0);
  const [messages, setMessages] = useState([]);
  const [sentMessages, setSentMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // New message dialog states
  const [newMessageDialog, setNewMessageDialog] = useState(false);
  const [newMessage, setNewMessage] = useState({
    subject: '',
    content: '',
    priority: 'normal',
    category: 'general',
    receivers: [],
    targetRoles: [],
    requiresAcknowledgment: false
  });
  const [availableUsers, setAvailableUsers] = useState([]);
  const [messageSending, setMessageSending] = useState(false);
  
  // Message detail dialog states
  const [messageDetailDialog, setMessageDetailDialog] = useState(false);
  const [acknowledgmentNote, setAcknowledgmentNote] = useState('');
  
  // Fetch messages when component mounts or when tab changes
  useEffect(() => {
    fetchMessages();
  }, [tab]);
  
  // Fetch available users for sending messages
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(
          'http://localhost:5000/api/admin/users',
          { headers: { 'x-auth-token': token } }
        );
        
        // Filter out current user
        const users = response.data.filter(u => u._id !== user?._id);
        setAvailableUsers(users);
      } catch (error) {
        console.error('Error fetching users:', error);
      }
    };
    
    if (user && user.role === 'admin') {
      fetchUsers();
    }
  }, [user]);
  
  const fetchMessages = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const token = localStorage.getItem('token');
      if (!token) return;
      
      if (tab === 0) {
        // Fetch inbox messages
        const response = await axios.get(
          'http://localhost:5000/api/messages',
          { headers: { 'x-auth-token': token } }
        );
        
        setMessages(response.data.messages);
        
        // Count unread messages
        const unread = response.data.messages.filter(msg => {
          const receiver = msg.receivers.find(r => r.user._id === user?._id);
          return receiver && !receiver.readAt;
        }).length;
        
        setUnreadCount(unread);
      } else {
        // Fetch sent messages
        const response = await axios.get(
          'http://localhost:5000/api/messages/sent',
          { headers: { 'x-auth-token': token } }
        );
        
        setSentMessages(response.data.messages);
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
      setError('Failed to load messages. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleTabChange = (event, newValue) => {
    setTab(newValue);
  };
  
  const handleOpenNewMessage = () => {
    setNewMessage({
      subject: '',
      content: '',
      priority: 'normal',
      category: 'general',
      receivers: [],
      targetRoles: [],
      requiresAcknowledgment: false
    });
    setNewMessageDialog(true);
  };
  
  const handleNewMessageChange = (e) => {
    const { name, value } = e.target;
    setNewMessage(prev => ({
      ...prev,
      [name]: value
    }));
  };
  
  const handleSendMessage = async () => {
    try {
      setMessageSending(true);
      
      // Validate required fields
      if (!newMessage.subject || !newMessage.content) {
        setError('Subject and message content are required');
        return;
      }
      
      // Validate receivers or target roles
      if (
        (!newMessage.receivers || newMessage.receivers.length === 0) && 
        (!newMessage.targetRoles || newMessage.targetRoles.length === 0)
      ) {
        setError('Please select at least one recipient or role');
        return;
      }
      
      const token = localStorage.getItem('token');
      
      await axios.post(
        'http://localhost:5000/api/messages',
        newMessage,
        { headers: { 'x-auth-token': token } }
      );
      
      // Close dialog and refresh messages
      setNewMessageDialog(false);
      fetchMessages();
    } catch (err) {
      console.error('Error sending message:', err);
      setError('Failed to send message. Please try again.');
    } finally {
      setMessageSending(false);
    }
  };
  
  const handleViewMessage = async (messageId) => {
    try {
      setLoading(true);
      
      const token = localStorage.getItem('token');
      
      const response = await axios.get(
        `http://localhost:5000/api/messages/${messageId}`,
        { headers: { 'x-auth-token': token } }
      );
      
      setSelectedMessage(response.data);
      setMessageDetailDialog(true);
      
      // Refresh messages to update read status
      fetchMessages();
    } catch (err) {
      console.error('Error fetching message details:', err);
      setError('Failed to load message details. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleAcknowledgeMessage = async () => {
    try {
      setLoading(true);
      
      const token = localStorage.getItem('token');
      
      await axios.post(
        `http://localhost:5000/api/messages/${selectedMessage._id}/acknowledge`,
        { notes: acknowledgmentNote },
        { headers: { 'x-auth-token': token } }
      );
      
      // Close dialog and refresh messages
      setMessageDetailDialog(false);
      setSelectedMessage(null);
      setAcknowledgmentNote('');
      fetchMessages();
    } catch (err) {
      console.error('Error acknowledging message:', err);
      setError('Failed to acknowledge message. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }
    
    try {
      setLoading(true);
      
      const token = localStorage.getItem('token');
      
      await axios.delete(
        `http://localhost:5000/api/messages/${messageId}`,
        { headers: { 'x-auth-token': token } }
      );
      
      // Refresh messages
      fetchMessages();
      
      // Close detail dialog if open
      if (selectedMessage && selectedMessage._id === messageId) {
        setMessageDetailDialog(false);
        setSelectedMessage(null);
      }
    } catch (err) {
      console.error('Error deleting message:', err);
      setError('Failed to delete message. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const renderPriorityIcon = (priority) => {
    switch (priority) {
      case 'emergency':
        return <ReportIcon color="error" />;
      case 'urgent':
        return <WarningIcon color="warning" />;
      case 'important':
        return <FlagIcon color="primary" />;
      default:
        return null;
    }
  };
  
  const isMessageUnread = (message) => {
    if (!user) return false;
    
    const receiver = message.receivers.find(r => 
      r.user._id === user._id || r.user === user._id
    );
    
    return receiver && !receiver.readAt;
  };
  
  const isMessageAcknowledged = (message) => {
    if (!user || !message.acknowledgments) return false;
    
    return message.acknowledgments.some(ack => 
      ack.user._id === user._id || ack.user === user._id
    );
  };
  
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">
          Messaging System
        </Typography>
        <Box>
          <Button 
            variant="contained" 
            startIcon={<SendIcon />}
            onClick={handleOpenNewMessage}
            sx={{ mr: 1 }}
          >
            New Message
          </Button>
          <IconButton onClick={fetchMessages} disabled={loading}>
            <RefreshIcon />
          </IconButton>
        </Box>
      </Box>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={tab}
          onChange={handleTabChange}
          variant="fullWidth"
        >
          <Tab 
            icon={<InboxIcon />} 
            label={
              <Badge badgeContent={unreadCount} color="error">
                Inbox
              </Badge>
            }
          />
          <Tab icon={<OutboxIcon />} label="Sent" />
        </Tabs>
      </Paper>
      
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : tab === 0 ? (
        // Inbox tab
        <Paper>
          {messages.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography color="textSecondary">No messages</Typography>
            </Box>
          ) : (
            <List>
              {messages.map((message, index) => (
                <React.Fragment key={message._id}>
                  <ListItem 
                    button 
                    onClick={() => handleViewMessage(message._id)}
                    sx={{
                      bgcolor: isMessageUnread(message) ? 
                        `${theme.palette.primary.main}10` : 'inherit'
                    }}
                  >
                    <ListItemAvatar>
                      <Badge 
                        overlap="circular"
                        badgeContent={renderPriorityIcon(message.priority)}
                      >
                        <Avatar>
                          {message.sender.firstName?.charAt(0) || 
                           message.sender.username?.charAt(0) || 'U'}
                        </Avatar>
                      </Badge>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Typography 
                            component="span"
                            sx={{ 
                              fontWeight: isMessageUnread(message) ? 'bold' : 'normal',
                              mr: 1
                            }}
                          >
                            {message.subject}
                          </Typography>
                          {message.requiresAcknowledgment && (
                            <Chip 
                              size="small" 
                              label={isMessageAcknowledged(message) ? "Acknowledged" : "Needs Acknowledgment"}
                              color={isMessageAcknowledged(message) ? "success" : "warning"}
                            />
                          )}
                        </Box>
                      }
                      secondary={
                        <>
                          <Typography 
                            component="span" 
                            variant="body2" 
                            color="textPrimary"
                          >
                            From: {message.sender.firstName ? 
                              `${message.sender.firstName} ${message.sender.lastName}` : 
                              message.sender.username}
                            {message.isFromCentralCommand && " (Central Command)"}
                          </Typography>
                          <br />
                          <Typography component="span" variant="body2">
                            {new Date(message.createdAt).toLocaleString()}
                          </Typography>
                        </>
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton 
                        edge="end" 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMessage(message._id);
                        }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                  {index < messages.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </Paper>
      ) : (
        // Sent tab
        <Paper>
          {sentMessages.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography color="textSecondary">No sent messages</Typography>
            </Box>
          ) : (
            <List>
              {sentMessages.map((message, index) => (
                <React.Fragment key={message._id}>
                  <ListItem button onClick={() => handleViewMessage(message._id)}>
                    <ListItemAvatar>
                      <Badge 
                        overlap="circular"
                        badgeContent={renderPriorityIcon(message.priority)}
                      >
                        <Avatar>
                          <SendIcon />
                        </Avatar>
                      </Badge>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Typography component="span" sx={{ mr: 1 }}>
                            {message.subject}
                          </Typography>
                          {message.requiresAcknowledgment && (
                            <Chip 
                              size="small" 
                              label={`Acknowledged: ${message.acknowledgments?.length || 0}/${
                                message.receivers?.length + 
                                (message.targetRoles?.length ? '?' : '0')
                              }`}
                              color={message.acknowledgments?.length > 0 ? "success" : "warning"}
                            />
                          )}
                        </Box>
                      }
                      secondary={
                        <>
                          <Typography 
                            component="span" 
                            variant="body2" 
                            color="textPrimary"
                          >
                            To: {message.receivers?.map(r => 
                              r.user.firstName ? 
                                `${r.user.firstName} ${r.user.lastName}` : 
                                r.user.username
                            ).join(', ')}
                            {message.targetRoles?.length > 0 && (
                              <> & All {message.targetRoles.join(', ')}</>
                            )}
                          </Typography>
                          <br />
                          <Typography component="span" variant="body2">
                            {new Date(message.createdAt).toLocaleString()}
                          </Typography>
                        </>
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton 
                        edge="end" 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMessage(message._id);
                        }}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                  {index < sentMessages.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </Paper>
      )}
      
      {/* New Message Dialog */}
      <Dialog 
        open={newMessageDialog} 
        onClose={() => setNewMessageDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>New Message</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          
          <TextField
            label="Subject"
            name="subject"
            value={newMessage.subject}
            onChange={handleNewMessageChange}
            fullWidth
            margin="normal"
            required
          />
          
          <TextField
            label="Message"
            name="content"
            value={newMessage.content}
            onChange={handleNewMessageChange}
            multiline
            rows={6}
            fullWidth
            margin="normal"
            required
          />
          
          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Recipients</InputLabel>
              <Select
                multiple
                name="receivers"
                value={newMessage.receivers}
                onChange={handleNewMessageChange}
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((value) => {
                      const selectedUser = availableUsers.find(u => u._id === value);
                      return (
                        <Chip 
                          key={value} 
                          label={
                            selectedUser?.firstName ? 
                              `${selectedUser.firstName} ${selectedUser.lastName}` : 
                              selectedUser?.username
                          } 
                        />
                      );
                    })}
                  </Box>
                )}
              >
                {availableUsers.map(user => (
                  <MenuItem key={user._id} value={user._id}>
                    {user.firstName ? 
                      `${user.firstName} ${user.lastName} (${user.role})` : 
                      `${user.username} (${user.role})`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            
            <FormControl fullWidth>
              <InputLabel>Target Roles</InputLabel>
              <Select
                multiple
                name="targetRoles"
                value={newMessage.targetRoles}
                onChange={handleNewMessageChange}
                renderValue={(selected) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selected.map((role) => (
                      <Chip key={role} label={role.replace('_', ' ')} />
                    ))}
                  </Box>
                )}
              >
                <MenuItem value="admin">Admin</MenuItem>
                <MenuItem value="security_officer">Security Officer</MenuItem>
                <MenuItem value="gatekeeper">Gatekeeper</MenuItem>
                <MenuItem value="operator">Operator</MenuItem>
                <MenuItem value="viewer">Viewer</MenuItem>
              </Select>
            </FormControl>
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Priority</InputLabel>
              <Select
                name="priority"
                value={newMessage.priority}
                onChange={handleNewMessageChange}
              >
                <MenuItem value="normal">Normal</MenuItem>
                <MenuItem value="important">Important</MenuItem>
                <MenuItem value="urgent">Urgent</MenuItem>
                <MenuItem value="emergency">Emergency</MenuItem>
              </Select>
            </FormControl>
            
            <FormControl fullWidth>
              <InputLabel>Category</InputLabel>
              <Select
                name="category"
                value={newMessage.category}
                onChange={handleNewMessageChange}
              >
                <MenuItem value="general">General</MenuItem>
                <MenuItem value="incident">Incident</MenuItem>
                <MenuItem value="command">Command</MenuItem>
                <MenuItem value="alert">Alert</MenuItem>
                <MenuItem value="system">System</MenuItem>
              </Select>
            </FormControl>
          </Box>
          
          <Box sx={{ mt: 2 }}>
            <FormControl>
              <FormControlLabel
                control={
                  <Chip 
                    label="Requires Acknowledgment"
                    color={newMessage.requiresAcknowledgment ? "primary" : "default"}
                    onClick={() => setNewMessage(prev => ({
                      ...prev, 
                      requiresAcknowledgment: !prev.requiresAcknowledgment
                    }))}
                  />
                }
                label=""
              />
            </FormControl>
            
            {user?.role === 'admin' && (
              <FormControl sx={{ ml: 2 }}>
                <FormControlLabel
                  control={
                    <Chip 
                      label="Send as Central Command"
                      color={newMessage.isFromCentralCommand ? "error" : "default"}
                      onClick={() => setNewMessage(prev => ({
                        ...prev, 
                        isFromCentralCommand: !prev.isFromCentralCommand
                      }))}
                    />
                  }
                  label=""
                />
              </FormControl>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewMessageDialog(false)} disabled={messageSending}>
            Cancel
          </Button>
          <Button 
            onClick={handleSendMessage} 
            variant="contained" 
            color="primary"
            disabled={messageSending || !newMessage.subject || !newMessage.content}
            startIcon={messageSending ? <CircularProgress size={20} /> : <SendIcon />}
          >
            Send
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Message Detail Dialog */}
      <Dialog 
        open={messageDetailDialog} 
        onClose={() => setMessageDetailDialog(false)}
        maxWidth="md"
        fullWidth
      >
        {selectedMessage && (
          <>
            <DialogTitle sx={{ pb: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Typography variant="h6">
                  {selectedMessage.subject}
                </Typography>
                <Chip 
                  label={selectedMessage.priority}
                  color={PRIORITY_COLORS[selectedMessage.priority]}
                />
              </Box>
            </DialogTitle>
            <DialogContent dividers>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" color="textSecondary">
                  From: {selectedMessage.sender.firstName ? 
                    `${selectedMessage.sender.firstName} ${selectedMessage.sender.lastName}` : 
                    selectedMessage.sender.username}
                  {selectedMessage.isFromCentralCommand && " (Central Command)"}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  To: {selectedMessage.receivers?.map(r => 
                    r.user.firstName ? 
                      `${r.user.firstName} ${r.user.lastName}` : 
                      r.user.username
                  ).join(', ')}
                  {selectedMessage.targetRoles?.length > 0 && (
                    <> & All {selectedMessage.targetRoles.join(', ')}</>
                  )}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Date: {new Date(selectedMessage.createdAt).toLocaleString()}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Category: {selectedMessage.category}
                </Typography>
              </Box>
              
              <Divider sx={{ my: 2 }} />
              
              <Typography variant="body1" paragraph>
                {selectedMessage.content}
              </Typography>
              
              {selectedMessage.relatedAnomaly && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2">
                    Related Anomaly:
                  </Typography>
                  <Paper variant="outlined" sx={{ p: 2, mt: 1 }}>
                    <Typography variant="body2">
                      Type: {selectedMessage.relatedAnomaly.type}
                    </Typography>
                    <Typography variant="body2">
                      Location: {selectedMessage.relatedAnomaly.location}
                    </Typography>
                    <Typography variant="body2">
                      Status: {selectedMessage.relatedAnomaly.status}
                    </Typography>
                    <Typography variant="body2">
                      Detected: {new Date(selectedMessage.relatedAnomaly.timestamp).toLocaleString()}
                    </Typography>
                  </Paper>
                </Box>
              )}
              
              {selectedMessage.requiresAcknowledgment && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle1">
                    This message requires acknowledgment
                  </Typography>
                  
                  {selectedMessage.acknowledgments?.some(
                    ack => ack.user._id === user?._id || ack.user === user?._id
                  ) ? (
                    <Alert severity="success" sx={{ mt: 1 }}>
                      You have acknowledged this message
                    </Alert>
                  ) : (
                    <Box sx={{ mt: 1 }}>
                      <TextField
                        label="Acknowledgment Notes"
                        value={acknowledgmentNote}
                        onChange={(e) => setAcknowledgmentNote(e.target.value)}
                        multiline
                        rows={2}
                        fullWidth
                        margin="normal"
                      />
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={handleAcknowledgeMessage}
                        startIcon={loading ? <CircularProgress size={20} /> : <CheckCircleIcon />}
                        disabled={loading}
                        sx={{ mt: 1 }}
                      >
                        Acknowledge
                      </Button>
                    </Box>
                  )}
                </Box>
              )}
              
              {selectedMessage.acknowledgments?.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle1">
                    Acknowledgments:
                  </Typography>
                  <List dense>
                    {selectedMessage.acknowledgments.map(ack => (
                      <ListItem key={ack._id}>
                        <ListItemAvatar>
                          <Avatar>
                            {ack.user.firstName?.charAt(0) || 
                             ack.user.username?.charAt(0) || 'U'}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            ack.user.firstName ? 
                              `${ack.user.firstName} ${ack.user.lastName}` : 
                              ack.user.username
                          }
                          secondary={
                            <>
                              <Typography component="span" variant="body2">
                                {new Date(ack.acknowledgedAt).toLocaleString()}
                              </Typography>
                              {ack.notes && (
                                <>
                                  <br />
                                  <Typography component="span" variant="body2">
                                    Note: {ack.notes}
                                  </Typography>
                                </>
                              )}
                            </>
                          }
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              )}
            </DialogContent>
            <DialogActions>
              <Button 
                onClick={() => setMessageDetailDialog(false)}
                variant="outlined"
              >
                Close
              </Button>
              <Button
                onClick={() => handleDeleteMessage(selectedMessage._id)}
                color="error"
                startIcon={<DeleteIcon />}
              >
                Delete
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default Messaging; 