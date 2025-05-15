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
    console.log('Creating new WebSocket connection');
    
    // Create a more robust WebSocket URL that works across environments
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    const port = process.env.NODE_ENV === 'production' ? window.location.port : '5000';
    const wsUrl = `${protocol}//${host}${port ? ':' + port : ''}/ws/video-feed`;
    
    console.log(`Connecting to WebSocket at: ${wsUrl}`);
    this.socket = new WebSocket(wsUrl);
    
    this.socket.onopen = () => {
      console.log('WebSocket connection established');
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
        console.log(`Reconnecting... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        setTimeout(() => this.connect(), this.reconnectDelay);
      }
    };
    
    this.socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.notifyListeners('error', error);
    };
    
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'ping') {
          this.send({ type: 'pong' });
          return;
        }
        this.notifyListeners('message', message);
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };
  }
  
  disconnect() {
    if (this.socket) {
      console.log('Closing WebSocket connection explicitly');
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
      console.warn('Cannot send message: WebSocket is not connected');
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
  
  startHeartbeat() {
    this.stopHeartbeat();
    // Send periodic heartbeats to keep the connection alive
    this.heartbeatInterval = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.send({ type: 'heartbeat' });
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
