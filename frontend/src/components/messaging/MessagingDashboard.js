import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Tabs,
  Tab,
  Badge,
  Grid,
  IconButton,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Snackbar,
  Card,
  CardContent,
  Fab,
  Tooltip,
  CircularProgress
} from '@mui/material';
import {
  Inbox as InboxIcon,
  Send as SendIcon,
  Chat as ChatIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
  Warning as EmergencyIcon,
  Announcement as CampaignIcon
} from '@mui/icons-material';
import { UserContext } from '../../contexts/UserContext';
import messagingService from '../../services/messagingService';
import MessageList from './MessageList';
import MessageComposer from './MessageComposer';
import ConversationView from './ConversationView';
import EmergencyAlertDialog from './EmergencyAlertDialog';
import BroadcastDialog from './BroadcastDialog';

const MessagingDashboard = () => {
  const { user } = useContext(UserContext);
  const [activeTab, setActiveTab] = useState(0);
  const [messages, setMessages] = useState([]);
  const [sentMessages, setSentMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Dialog states
  const [composeOpen, setComposeOpen] = useState(false);
  const [emergencyDialogOpen, setEmergencyDialogOpen] = useState(false);
  const [broadcastDialogOpen, setBroadcastDialogOpen] = useState(false);
  
  // Filter states
  const [messageType, setMessageType] = useState('all');
  const [priority, setPriority] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  
  // Notification state
  const [notification, setNotification] = useState({ open: false, message: '', severity: 'info' });

  // Initialize messaging service and load data
  useEffect(() => {
    if (user) {
      initializeMessaging();
      loadMessagingData();
    }
  }, [user]); // Remove loadMessagingData dependency to fix hoisting issue

  // Setup real-time event listeners
  useEffect(() => {
    const handleNewMessage = (data) => {
      console.log('New message received:', data);
      setNotification({
        open: true,
        message: `New message from ${data.message.sender.username}`,
        severity: 'info'
      });
      // Use functional update to avoid dependency
      loadMessages();
      updateUnreadCount();
    };

    const handleBroadcastAlert = (data) => {
      setNotification({
        open: true,
        message: `🚨 Alert: ${data.message.content}`,
        severity: 'warning'
      });
      loadMessages();
    };

    const handleEmergencyBroadcast = (data) => {
      setNotification({
        open: true,
        message: `🆘 EMERGENCY: ${data.message}`,
        severity: 'error'
      });
    };

    const handleAnomalyAlert = (data) => {
      setNotification({
        open: true,
        message: `⚠️ Anomaly detected: ${data.message.content}`,
        severity: 'warning'
      });
      loadMessages();
    };

    const handleTestAlert = (data) => {
      setNotification({
        open: true,
        message: `🧪 Test Alert: ${data.message || 'Test alert triggered'}`,
        severity: 'warning'
      });
      loadMessages();
    };

    const handleCameraTestAlert = (data) => {
      setNotification({
        open: true,
        message: `🧪 Camera Test Alert: ${data.message || 'Camera test alert triggered'}`,
        severity: 'warning'
      });
      loadMessages();
    };

    const handleRoleTestAlert = (data) => {
      setNotification({
        open: true,
        message: `🧪 Role Test Alert: ${data.message || 'Role test alert triggered'}`,
        severity: 'warning'
      });
      loadMessages();
    };

    // Add event listeners
    messagingService.addEventListener('new_message', handleNewMessage);
    messagingService.addEventListener('broadcast_alert', handleBroadcastAlert);
    messagingService.addEventListener('emergency_broadcast', handleEmergencyBroadcast);
    messagingService.addEventListener('anomaly_alert', handleAnomalyAlert);
    messagingService.addEventListener('test_alert', handleTestAlert);
    messagingService.addEventListener('camera_test_alert', handleCameraTestAlert);
    messagingService.addEventListener('role_test_alert', handleRoleTestAlert);

    // Cleanup listeners on unmount
    return () => {
      messagingService.removeEventListener('new_message', handleNewMessage);
      messagingService.removeEventListener('broadcast_alert', handleBroadcastAlert);
      messagingService.removeEventListener('emergency_broadcast', handleEmergencyBroadcast);
      messagingService.removeEventListener('anomaly_alert', handleAnomalyAlert);
      messagingService.removeEventListener('test_alert', handleTestAlert);
      messagingService.removeEventListener('camera_test_alert', handleCameraTestAlert);
      messagingService.removeEventListener('role_test_alert', handleRoleTestAlert);
    };
  }, []); // Remove loadMessages dependency to avoid hoisting issues

  const initializeMessaging = async () => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        messagingService.connect(token);
      }
    } catch (error) {
      console.error('Failed to initialize messaging:', error);
    }
  };

  const loadMessages = useCallback(async () => {
    try {
      const params = {};
      if (messageType !== 'all') params.messageType = messageType;
      if (priority !== 'all') params.priority = priority;
      if (unreadOnly) params.unreadOnly = 'true';

      const response = await messagingService.getMessages(params);
      setMessages(response.data.messages);
      setUnreadCount(response.data.unreadCount);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  }, [messageType, priority, unreadOnly]);

  const loadMessagingData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadMessages(),
        loadSentMessages(),
        loadConversations(),
        loadStatistics()
      ]);
    } catch (error) {
      console.error('Error loading messaging data:', error);
      setNotification({
        open: true,
        message: 'Failed to load messaging data',
        severity: 'error'
      });
    } finally {
      setLoading(false);
    }
  }, [loadMessages]); // Only include loadMessages since it has dependencies

  const loadSentMessages = async () => {
    try {
      const response = await messagingService.getSentMessages();
      setSentMessages(response.data.messages);
    } catch (error) {
      console.error('Error loading sent messages:', error);
    }
  };

  const loadConversations = async () => {
    try {
      const response = await messagingService.getConversations();
      setConversations(response.data);
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
  };

  const loadStatistics = async () => {
    try {
      const response = await messagingService.getMessageStatistics();
      setStatistics(response.data);
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  };

  const updateUnreadCount = async () => {
    try {
      const response = await messagingService.getMessages({ unreadOnly: 'true' });
      setUnreadCount(response.data.totalMessages);
    } catch (error) {
      console.error('Error updating unread count:', error);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleMessageRead = async (messageId) => {
    try {
      await messagingService.markAsRead(messageId);
      loadMessages(); // Refresh to update read status
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  };

  const handleMessageAcknowledge = useCallback(async (messageId, note) => {
    try {
      await messagingService.acknowledgeMessage(messageId, note);
      
      // Refresh messages to show updated acknowledgment status
      await loadMessages();
      
      setNotification({
        open: true,
        message: 'Message acknowledged successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error acknowledging message:', error);
      setNotification({
        open: true,
        message: 'Error acknowledging message',
        severity: 'error'
      });
    }
  }, []);

  const handleDeleteMessage = useCallback(async (messageId) => {
    try {
      await messagingService.deleteMessage(messageId);
      
      // Refresh messages to remove deleted message
      await loadMessages();
      await loadSentMessages();
      
      setNotification({
        open: true,
        message: 'Message deleted successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error deleting message:', error);
      setNotification({
        open: true,
        message: error.response?.data?.message || 'Error deleting message',
        severity: 'error'
      });
    }
  }, []);

  const handleSendEmergencyAlert = async (message, location) => {
    try {
      messagingService.emitEmergencyAlert(message, location);
      setNotification({
        open: true,
        message: 'Emergency alert sent successfully',
        severity: 'success'
      });
      setEmergencyDialogOpen(false);
    } catch (error) {
      console.error('Error sending emergency alert:', error);
      setNotification({
        open: true,
        message: 'Failed to send emergency alert',
        severity: 'error'
      });
    }
  };

  const handleSendBroadcast = async (broadcastData) => {
    try {
      await messagingService.broadcastAlert(broadcastData);
      setNotification({
        open: true,
        message: 'Broadcast sent successfully',
        severity: 'success'
      });
      setBroadcastDialogOpen(false);
      loadSentMessages();
    } catch (error) {
      console.error('Error sending broadcast:', error);
      setNotification({
        open: true,
        message: 'Failed to send broadcast',
        severity: 'error'
      });
    }
  };

  const canSendEmergencyAlerts = () => {
    return ['admin', 'security_officer', 'gatekeeper'].includes(user?.role);
  };

  const canSendBroadcasts = () => {
    return ['admin', 'security_officer'].includes(user?.role);
  };

  const canSendMessages = () => {
    return user?.role !== 'viewer';
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header with statistics */}
      {statistics && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Unread Messages
                </Typography>
                <Typography variant="h4" color="primary">
                  {statistics.summary.unreadCount}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Total Received
                </Typography>
                <Typography variant="h4">
                  {statistics.summary.totalReceived}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Urgent Messages
                </Typography>
                <Typography variant="h4" color="error">
                  {statistics.summary.urgentCount}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card>
              <CardContent>
                <Typography color="textSecondary" gutterBottom>
                  Pending Acknowledgments
                </Typography>
                <Typography variant="h4" color="warning.main">
                  {statistics.summary.pendingAcknowledgments}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Main messaging interface */}
      <Paper sx={{ width: '100%' }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2 }}>
          <Tabs value={activeTab} onChange={handleTabChange}>
            <Tab 
              icon={
                <Badge badgeContent={unreadCount} color="error">
                  <InboxIcon />
                </Badge>
              } 
              label="Inbox" 
            />
            <Tab icon={<SendIcon />} label="Sent" />
            <Tab icon={<ChatIcon />} label="Conversations" />
          </Tabs>
          
          <Box>
            <Tooltip title="Refresh">
              <IconButton onClick={loadMessagingData}>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            
            {canSendEmergencyAlerts() && (
              <Tooltip title="Send Emergency Alert">
                <IconButton color="error" onClick={() => setEmergencyDialogOpen(true)}>
                  <EmergencyIcon />
                </IconButton>
              </Tooltip>
            )}
            
            {canSendBroadcasts() && (
              <Tooltip title="Send Broadcast">
                <IconButton color="warning" onClick={() => setBroadcastDialogOpen(true)}>
                  <CampaignIcon />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Box>

        {/* Filters */}
        {activeTab === 0 && (
          <Box sx={{ p: 2, bgcolor: 'grey.50' }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Message Type</InputLabel>
                  <Select
                    value={messageType}
                    label="Message Type"
                    onChange={(e) => setMessageType(e.target.value)}
                  >
                    <MenuItem value="all">All Types</MenuItem>
                    <MenuItem value="text">Text</MenuItem>
                    <MenuItem value="alert">Alert</MenuItem>
                    <MenuItem value="emergency">Emergency</MenuItem>
                    <MenuItem value="broadcast">Broadcast</MenuItem>
                    <MenuItem value="media">Media</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Priority</InputLabel>
                  <Select
                    value={priority}
                    label="Priority"
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    <MenuItem value="all">All Priorities</MenuItem>
                    <MenuItem value="low">Low</MenuItem>
                    <MenuItem value="normal">Normal</MenuItem>
                    <MenuItem value="high">High</MenuItem>
                    <MenuItem value="critical">Critical</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Button
                  variant={unreadOnly ? "contained" : "outlined"}
                  onClick={() => setUnreadOnly(!unreadOnly)}
                  size="small"
                >
                  Unread Only
                </Button>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Button
                  // variant="outlined"
                  onClick={loadMessages}
                  size="small"
                  startIcon={<RefreshIcon />}
                >
                  Apply Filters
                </Button>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* Content based on active tab */}
        <Box sx={{ minHeight: '400px' }}>
          {activeTab === 0 && (
            <MessageList
              messages={messages}
              onMessageRead={handleMessageRead}
              onMessageAcknowledge={handleMessageAcknowledge}
              onDelete={handleDeleteMessage}
              currentUserId={user?.id}
              currentUserRole={user?.role}
            />
          )}
          
          {activeTab === 1 && (
            <MessageList
              messages={sentMessages}
              isSentView={true}
              onDelete={handleDeleteMessage}
              currentUserId={user?.id}
              currentUserRole={user?.role}
            />
          )}
          
          {activeTab === 2 && (
            <ConversationView
              conversations={conversations}
              onConversationSelect={(conversation) => console.log('Conversation selected:', conversation)}
              currentUserId={user?.id}
            />
          )}
        </Box>
      </Paper>

      {/* Floating Action Buttons */}
      {canSendMessages() && (
        <Fab
          color="primary"
          aria-label="compose"
          sx={{ position: 'fixed', bottom: 16, right: 16 }}
          onClick={() => setComposeOpen(true)}
        >
          <AddIcon />
        </Fab>
      )}

      {/* Dialogs */}
      <MessageComposer
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSend={loadSentMessages}
      />

      <EmergencyAlertDialog
        open={emergencyDialogOpen}
        onClose={() => setEmergencyDialogOpen(false)}
        onSend={handleSendEmergencyAlert}
      />

      <BroadcastDialog
        open={broadcastDialogOpen}
        onClose={() => setBroadcastDialogOpen(false)}
        onSend={handleSendBroadcast}
      />

      {/* Notifications */}
      <Snackbar
        open={notification.open}
        autoHideDuration={6000}
        onClose={() => setNotification({ ...notification, open: false })}
      >
        <Alert
          onClose={() => setNotification({ ...notification, open: false })}
          severity={notification.severity}
          sx={{ width: '100%' }}
        >
          {notification.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default MessagingDashboard; 