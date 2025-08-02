class WebSocketService {
  constructor() {
    this.socket = null;
    this.listeners = [];
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 2000;
    this.isConnecting = false;
    this.heartbeatInterval = null;
  }

  connect() {
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      console.log('WebSocket already connected or connecting');
      return;
    }

    if (this.isConnecting) {
      console.log('WebSocket connection already in progress');
      return;
    }

    this.isConnecting = true;
    console.log('Creating new WebSocket connection to ML service');
    
    // Connect to the ML service WebSocket for violence detection (port 5002)
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const mlPort = process.env.NODE_ENV === 'production' ? '5002' : '5002';
    const wsUrl = `${protocol}//${host}:${mlPort}`;
    
    console.log(`Connecting to ML service WebSocket at: ${wsUrl}`);
    this.socket = new WebSocket(wsUrl);
    
    this.socket.onopen = () => {
      console.log('WebSocket connection established with ML service');
      this.isConnecting = false;
      this.reconnectAttempts = 0;
      this.startHeartbeat();
      this.notifyListeners('open', {});
    };
    
    this.socket.onclose = (event) => {
      console.log('WebSocket connection closed', event.code, event.reason);
      this.isConnecting = false;
      this.stopHeartbeat();
      
      this.notifyListeners('close', { code: event.code, reason: event.reason });
      
      // Attempt to reconnect if not deliberately closed
      if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        console.log(`Reconnecting to ML service... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        setTimeout(() => this.connect(), this.reconnectDelay);
      } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached. ML service may be unavailable.');
        this.notifyListeners('error', { message: 'ML service unavailable after multiple attempts' });
      }
    };
    
    this.socket.onerror = (error) => {
      console.error('WebSocket error with ML service:', error);
      this.notifyListeners('error', error);
    };
    
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        // Handle different message types from ML service
        switch (message.type) {
          case 'ping':
            this.send({ type: 'pong' });
            break;
          
          case 'connected':
            console.log('ML service connection confirmed:', message);
            break;
          
          case 'camera_registered':
            console.log('Camera registered with ML service:', message);
            break;
          
          case 'processing_status':
            console.log(`ML service processing status: ${message.status} for camera ${message.cameraId}`);
            break;
          
          case 'detection_result':
            console.log('Detection result from ML service:', message);
            break;
          
          case 'anomaly_detected':
            console.log('🚨 ANOMALY DETECTED by ML service:', message);
            break;
          
          case 'system_status':
            console.log('ML service system status:', message);
            break;
          
          case 'error':
            console.error('ML service error:', message);
            break;
          
          default:
            console.log('Unknown message from ML service:', message);
            break;
        }
        
        this.notifyListeners('message', message);
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };
  }
  
  disconnect() {
    if (this.socket) {
      console.log('Closing WebSocket connection to ML service explicitly');
      this.stopHeartbeat();
      // Use code 1000 for normal closure
      this.socket.close(1000, 'Closed by client');
      this.socket = null;
    }
  }
  
  send(data) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data));
    } else {
      console.warn('Cannot send message: WebSocket is not connected to ML service');
    }
  }
  
  addListener(event, callback) {
    this.listeners.push({ event, callback });
    return () => this.removeListener(event, callback);
  }
  
  removeListener(event, callback) {
    this.listeners = this.listeners.filter(
      listener => !(listener.event === event && listener.callback === callback)
    );
  }
  
  notifyListeners(event, data) {
    this.listeners
      .filter(listener => listener.event === event)
      .forEach(listener => listener.callback(data));
  }
  
  // Method to check if connected to ML service
  isConnected() {
    return this.socket && this.socket.readyState === WebSocket.OPEN;
  }
  
  // Method to get connection status
  getConnectionStatus() {
    if (!this.socket) return 'disconnected';
    
    switch (this.socket.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'closing';
      case WebSocket.CLOSED:
        return 'disconnected';
      default:
        return 'unknown';
    }
  }
  
  startHeartbeat() {
    this.stopHeartbeat();
    // Send periodic pings to keep the connection alive with ML service
    this.heartbeatInterval = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping', timestamp: new Date().toISOString() });
      }
    }, 30000); // every 30 seconds
  }
  
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }
}

// Export a singleton instance
export default new WebSocketService();
