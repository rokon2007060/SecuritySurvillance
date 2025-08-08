import axios from 'axios';
import io from 'socket.io-client';

class MessagingService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectInterval = null;
  }

  // Initialize Socket.IO connection
  connect(token) {
    if (this.socket) {
      this.disconnect();
    }

    try {
      const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
      const host = window.location.hostname;
      const port = process.env.NODE_ENV === 'production' ? window.location.port : '5000';
      const socketUrl = `${protocol}//${host}:${port}`;

      this.socket = io(socketUrl, {
        auth: {
          token: token
        },
        transports: ['websocket', 'polling'],
        autoConnect: true,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: this.maxReconnectAttempts
      });

      this.setupSocketListeners();
      console.log('🔗 Messaging service connecting to:', socketUrl);
    } catch (error) {
      console.error('❌ Failed to initialize messaging socket:', error);
    }
  }

  // Setup Socket.IO event listeners
  setupSocketListeners() {
    this.socket.on('connect', () => {
      console.log('✅ Messaging socket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.notifyListeners('connected', { timestamp: new Date() });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Messaging socket disconnected:', reason);
      this.isConnected = false;
      this.notifyListeners('disconnected', { reason, timestamp: new Date() });
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Messaging socket connection error:', error);
      this.notifyListeners('connection_error', { error: error.message });
    });

    // Message-related events
    this.socket.on('new_message', (data) => {
      console.log('📨 New message received:', data);
      this.notifyListeners('new_message', data);
    });

    this.socket.on('message_read', (data) => {
      this.notifyListeners('message_read', data);
    });

    this.socket.on('message_acknowledged', (data) => {
      this.notifyListeners('message_acknowledged', data);
    });

    this.socket.on('message_status_update', (data) => {
      this.notifyListeners('message_status_update', data);
    });

    // Typing indicators
    this.socket.on('user_typing', (data) => {
      this.notifyListeners('user_typing', data);
    });

    this.socket.on('user_stopped_typing', (data) => {
      this.notifyListeners('user_stopped_typing', data);
    });

    // Broadcast alerts
    this.socket.on('broadcast_alert', (data) => {
      console.log('🚨 Broadcast alert received:', data);
      this.notifyListeners('broadcast_alert', data);
    });

    this.socket.on('anomaly_alert', (data) => {
      console.log('⚠️ Anomaly alert received:', data);
      this.notifyListeners('anomaly_alert', data);
    });

    // Test alert events
    this.socket.on('test_alert', (data) => {
      console.log('🧪 Test alert received:', data);
      this.notifyListeners('test_alert', data);
    });

    this.socket.on('camera_test_alert', (data) => {
      console.log('🧪 Camera test alert received:', data);
      this.notifyListeners('camera_test_alert', data);
    });

    this.socket.on('role_test_alert', (data) => {
      console.log('🧪 Role test alert received:', data);
      this.notifyListeners('role_test_alert', data);
    });

    this.socket.on('emergency_broadcast', (data) => {
      console.log('🆘 Emergency broadcast received:', data);
      this.notifyListeners('emergency_broadcast', data);
    });

    // User status updates
    this.socket.on('user_status_change', (data) => {
      this.notifyListeners('user_status_change', data);
    });

    // Camera-related events
    this.socket.on('camera_status_alert', (data) => {
      this.notifyListeners('camera_status_alert', data);
    });

    this.socket.on('camera_control_notification', (data) => {
      this.notifyListeners('camera_control_notification', data);
    });

    // Error handling
    this.socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      this.notifyListeners('error', error);
    });
  }

  // Disconnect socket
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Add event listener
  addEventListener(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }

  // Remove event listener
  removeEventListener(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  // Notify all listeners of an event
  notifyListeners(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${event} listener:`, error);
        }
      });
    }
  }

  // Socket.IO actions
  emitTypingStart(recipientId, conversationId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('typing_start', { recipientId, conversationId });
    }
  }

  emitTypingStop(recipientId, conversationId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('typing_stop', { recipientId, conversationId });
    }
  }

  emitUserStatus(status) {
    if (this.socket && this.isConnected) {
      this.socket.emit('user_status', status);
    }
  }

  emitEmergencyAlert(message, location) {
    if (this.socket && this.isConnected) {
      this.socket.emit('emergency_alert', { message, location });
    }
  }

  emitAcknowledgeAnomaly(anomalyId, note) {
    if (this.socket && this.isConnected) {
      this.socket.emit('acknowledge_anomaly', { anomalyId, note });
    }
  }

  emitCameraControlRequest(cameraId, action) {
    if (this.socket && this.isConnected) {
      this.socket.emit('camera_control_request', { cameraId, action });
    }
  }

  // REST API methods
  async getMessages(params = {}) {
    try {
      const response = await axios.get('/api/messages', {
        params,
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching messages:', error);
      throw error;
    }
  }

  async getSentMessages(params = {}) {
    try {
      const response = await axios.get('/api/messages/sent', {
        params,
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching sent messages:', error);
      throw error;
    }
  }

  async sendMessage(messageData, attachments = []) {
    try {
      const formData = new FormData();
      
      // Add message data
      Object.keys(messageData).forEach(key => {
        if (Array.isArray(messageData[key])) {
          formData.append(key, JSON.stringify(messageData[key]));
        } else {
          formData.append(key, messageData[key]);
        }
      });

      // Add attachments
      attachments.forEach((file, index) => {
        formData.append('attachments', file);
      });

      const response = await axios.post('/api/messages', formData, {
        headers: {
          'x-auth-token': localStorage.getItem('token'),
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  }

  async markAsRead(messageId) {
    try {
      const response = await axios.put(`/api/messages/${messageId}/read`, {}, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error marking message as read:', error);
      throw error;
    }
  }

  async acknowledgeMessage(messageId, note = '') {
    try {
      const response = await axios.put(`/api/messages/${messageId}/acknowledge`, 
        { note }, 
        {
          headers: { 'x-auth-token': localStorage.getItem('token') }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error acknowledging message:', error);
      throw error;
    }
  }

  async getConversations() {
    try {
      const response = await axios.get('/api/messages/conversations', {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching conversations:', error);
      throw error;
    }
  }

  async getConversationWithUser(userId, params = {}) {
    try {
      const response = await axios.get(`/api/messages/conversation/${userId}`, {
        params,
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching conversation:', error);
      throw error;
    }
  }

  async getAvailableUsers() {
    try {
      const response = await axios.get('/api/messages/users', {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching available users:', error);
      throw error;
    }
  }

  async broadcastAlert(alertData) {
    try {
      const response = await axios.post('/api/messages/broadcast-alert', alertData, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error broadcasting alert:', error);
      throw error;
    }
  }

  async getMessage(messageId) {
    try {
      const response = await axios.get(`/api/messages/${messageId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching message:', error);
      throw error;
    }
  }

  async deleteMessage(messageId) {
    try {
      const response = await axios.delete(`/api/messages/${messageId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error deleting message:', error);
      throw error;
    }
  }

  async getMessageStatistics() {
    try {
      const response = await axios.get('/api/messages/statistics/dashboard', {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching message statistics:', error);
      throw error;
    }
  }

  // Utility methods
  isConnectedToSocket() {
    return this.isConnected;
  }

  getSocket() {
    return this.socket;
  }

  // Download attachment with authentication
  async downloadAttachment(fileId, originalName, mimeType) {
    try {
      const response = await axios.get(`/api/messages/attachment/${fileId}`, {
        responseType: 'blob',
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      // Create blob URL
      const blob = new Blob([response.data], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      
      return {
        blob,
        url,
        originalName,
        mimeType,
        size: blob.size
      };
    } catch (error) {
      console.error('Error downloading attachment:', error);
      throw error;
    }
  }

}

// Create singleton instance
const messagingService = new MessagingService();
export default messagingService; 