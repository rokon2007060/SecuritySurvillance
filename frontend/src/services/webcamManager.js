class WebcamManager {
  constructor() {
    this.activeStream = null;
    this.activeCamera = null;
    this.activeVideoElement = null;
    this.listeners = new Set();
    this.isRequesting = false;
    this.pendingRequest = null;
    this.requestQueue = new Map();
    this.fallbackAttempts = new Map();
    this.deviceCache = new Map();
  }

  // Register a component that wants to use the webcam
  registerListener(cameraId, callback) {
    const listener = { cameraId, callback };
    this.listeners.add(listener);
    
    // If this camera is already active, notify immediately
    if (this.activeCamera === cameraId && this.activeStream) {
      try {
        callback(this.activeStream, true);
      } catch (error) {
        console.error('WebcamManager: Error in listener callback during registration:', error);
      }
    }
    
    return () => {
      this.listeners.delete(listener);
      // If this was the active camera and no one else is listening, stop the stream
      if (this.activeCamera === cameraId) {
        const hasOtherListeners = Array.from(this.listeners).some(l => l.cameraId === cameraId);
        if (!hasOtherListeners) {
          // Add a small delay to prevent race conditions with React Strict Mode
          setTimeout(() => {
            // Double-check that no new listeners were added
            const stillHasListeners = Array.from(this.listeners).some(l => l.cameraId === cameraId);
            if (!stillHasListeners && this.activeCamera === cameraId) {
              this.stopWebcam();
            }
          }, 100);
        }
      }
    };
  }

  // Request exclusive webcam access for a specific camera
  async requestWebcam(cameraId, deviceId = null) {
    // If there's already a pending request for the same camera, return it
    if (this.requestQueue.has(cameraId)) {
      console.log(`WebcamManager: Reusing pending request for camera ${cameraId}`);
      return this.requestQueue.get(cameraId);
    }

    // If this camera is already active, return the existing stream
    if (this.activeCamera === cameraId && this.activeStream) {
      console.log(`WebcamManager: Camera ${cameraId} already active, returning existing stream`);
      return this.activeStream;
    }

    // Create the request promise and add it to the queue
    const requestPromise = this._requestWebcamInternal(cameraId, deviceId);
    this.requestQueue.set(cameraId, requestPromise);

    try {
      const stream = await requestPromise;
      return stream;
    } finally {
      this.requestQueue.delete(cameraId);
    }
  }

  // Internal method to handle the actual webcam request
  async _requestWebcamInternal(cameraId, deviceId = null) {
    // If another camera is active, stop it first
    if (this.activeStream && this.activeCamera !== cameraId) {
      console.log(`WebcamManager: Stopping camera ${this.activeCamera} to start camera ${cameraId}`);
      this.stopWebcam();
      // Add small delay to ensure cleanup is complete
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    // Prevent multiple simultaneous requests with better queue management
    if (this.isRequesting) {
      console.log(`WebcamManager: Another request in progress, waiting for camera ${cameraId}`);
      
      // Wait for current request to complete with shorter timeout
      let attempts = 0;
      const maxAttempts = 10; // Reduced from 20 to 10 (3 seconds max)
      while (this.isRequesting && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 300));
        attempts++;
      }
      
      // If still requesting after wait, check if we have the stream we wanted
      if (this.activeCamera === cameraId && this.activeStream) {
        console.log(`WebcamManager: Found existing stream for camera ${cameraId} after wait`);
        return this.activeStream;
      }
      
      // If still requesting, reject to prevent deadlock
      if (this.isRequesting) {
        throw new Error('Webcam request timeout - please try again');
      }
    }

    this.isRequesting = true;
    console.log(`WebcamManager: Starting webcam request for camera ${cameraId}`);

    try {
      const constraints = await this._getBestConstraints(deviceId);
      
      console.log(`WebcamManager: Requesting webcam access for camera ${cameraId}`, constraints);
      
      // Add timeout to the getUserMedia call
      const streamPromise = navigator.mediaDevices.getUserMedia(constraints);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Webcam request timeout')), 10000)
      );
      
      const stream = await Promise.race([streamPromise, timeoutPromise]);
      
      // Check if we were cancelled while waiting
      if (!this.isRequesting) {
        console.log(`WebcamManager: Request was cancelled for camera ${cameraId}, stopping stream`);
        stream.getTracks().forEach(track => track.stop());
        throw new Error('Webcam request was cancelled');
      }
      
      // Double-check if another request overtook us
      if (this.activeStream && this.activeCamera !== cameraId) {
        console.log(`WebcamManager: Another camera became active during request, stopping new stream`);
        stream.getTracks().forEach(track => track.stop());
        throw new Error('Another camera became active during request');
      }
      
      this.activeStream = stream;
      this.activeCamera = cameraId;
      this.fallbackAttempts.delete(cameraId);

      // Add stream event listeners for automatic cleanup
      stream.getVideoTracks().forEach(track => {
        track.addEventListener('ended', () => {
          console.log(`WebcamManager: Video track ended for camera ${cameraId}`);
          if (this.activeCamera === cameraId) {
            this.stopWebcam();
          }
        });
      });

      // Notify all listeners for this camera
      this.notifyListeners(cameraId, stream, true);

      console.log(`WebcamManager: Webcam access granted for camera ${cameraId}`);
      return stream;

    } catch (error) {
      console.error(`WebcamManager: Failed to get webcam for camera ${cameraId}:`, error);
      
      // Handle specific error types
      if (error.name === 'NotAllowedError') {
        throw new Error('Camera permission denied. Please allow camera access and try again.');
      } else if (error.name === 'NotFoundError') {
        throw new Error('No camera found. Please check your camera connection.');
      } else if (error.name === 'NotReadableError') {
        throw new Error('Camera is in use by another application. Please close other camera apps and try again.');
      } else if (error.name === 'OverconstrainedError') {
        throw new Error('Camera does not support the requested settings. Trying fallback...');
      } else if (error.name === 'TypeError') {
        throw new Error('Camera constraints are invalid. Please check camera settings.');
      }
      
      // Try fallback constraints if this is first attempt and not a permission issue
      if (!deviceId && !this.fallbackAttempts.get(cameraId) && error.name !== 'NotAllowedError') {
        console.log(`WebcamManager: Trying fallback constraints for camera ${cameraId}`);
        this.fallbackAttempts.set(cameraId, true);
        
        try {
          const fallbackConstraints = {
            video: {
              width: { ideal: 640, max: 1280 },
              height: { ideal: 480, max: 720 },
              frameRate: { ideal: 15, max: 30 }
            }
          };
          
          const fallbackStream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
          
          if (!this.isRequesting) {
            fallbackStream.getTracks().forEach(track => track.stop());
            throw new Error('Webcam request was cancelled');
          }
          
          // Check if another request overtook us during fallback
          if (this.activeStream && this.activeCamera !== cameraId) {
            console.log(`WebcamManager: Another camera became active during fallback, stopping stream`);
            fallbackStream.getTracks().forEach(track => track.stop());
            throw new Error('Another camera became active during fallback');
          }
          
          this.activeStream = fallbackStream;
          this.activeCamera = cameraId;
          
          // Add event listeners for fallback stream too
          fallbackStream.getVideoTracks().forEach(track => {
            track.addEventListener('ended', () => {
              console.log(`WebcamManager: Fallback video track ended for camera ${cameraId}`);
              if (this.activeCamera === cameraId) {
                this.stopWebcam();
              }
            });
          });
          
          this.notifyListeners(cameraId, fallbackStream, true);
          
          console.log(`WebcamManager: Fallback webcam access granted for camera ${cameraId}`);
          return fallbackStream;
          
        } catch (fallbackError) {
          console.error(`WebcamManager: Fallback also failed for camera ${cameraId}:`, fallbackError);
          // Use the fallback error if it's more specific
          if (fallbackError.name === 'NotAllowedError') {
            throw new Error('Camera permission denied. Please allow camera access and try again.');
          }
        }
      }
      
      // Clean up on error
      this.activeStream = null;
      this.activeCamera = null;
      
      // Only re-throw if it's not an abort error in development
      if (error.name === 'AbortError' || error.message.includes('aborted') || error.message.includes('interrupted')) {
        console.warn(`WebcamManager: Webcam request aborted for camera ${cameraId} (this is normal in React Strict Mode)`);
        throw new Error('Webcam access was interrupted');
      }
      
      throw error;
    } finally {
      this.isRequesting = false;
      console.log(`WebcamManager: Request completed for camera ${cameraId}`);
    }
  }

  // Get best constraints based on available devices
  async _getBestConstraints(deviceId = null) {
    try {
      const devices = await this.getAvailableCameras();
      
      // Use specific device if provided and available
      if (deviceId) {
        const deviceExists = devices.some(device => device.deviceId === deviceId);
        if (deviceExists) {
          return {
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
          };
        }
      }
      
      // Default constraints with environment camera preference
      return {
        video: {
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          facingMode: { ideal: 'environment', fallback: 'user' },
          frameRate: { ideal: 30, min: 15 }
        }
      };
    } catch (error) {
      console.warn('WebcamManager: Error getting device constraints, using defaults:', error);
      return {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
    }
  }

  // Stop the webcam and notify listeners
  stopWebcam() {
    if (this.activeStream) {
      console.log(`WebcamManager: Stopping webcam for camera ${this.activeCamera}`);
      
      const currentCamera = this.activeCamera;
      
      // Stop all tracks safely
      try {
        this.activeStream.getTracks().forEach(track => {
          if (track.readyState !== 'ended') {
            track.stop();
          }
        });
      } catch (error) {
        console.warn('WebcamManager: Error stopping tracks:', error);
      }

      // Reset state first
      this.activeStream = null;
      this.activeCamera = null;
      this.activeVideoElement = null;

      // Then notify listeners that the stream stopped
      if (currentCamera) {
        this.notifyListeners(currentCamera, null, false);
      }
    }
  }

  // Check if a specific camera has exclusive webcam access
  isActiveCamera(cameraId) {
    return this.activeCamera === cameraId && this.activeStream && this.activeStream.active;
  }

  // Get the current active camera ID
  getActiveCamera() {
    return this.activeCamera;
  }

  // Get available cameras
  async getAvailableCameras() {
    try {
      const cacheKey = 'devices';
      const cached = this.deviceCache.get(cacheKey);
      
      // Use cached devices if available and not too old (30 seconds)
      if (cached && (Date.now() - cached.timestamp) < 30000) {
        return cached.devices;
      }
      
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter(device => device.kind === 'videoinput');
      
      // Cache the results
      this.deviceCache.set(cacheKey, {
        devices: videoInputs,
        timestamp: Date.now()
      });
      
      return videoInputs;
    } catch (error) {
      console.error('WebcamManager: Error getting available cameras:', error);
      return [];
    }
  }

  // Notify all listeners for a specific camera
  notifyListeners(cameraId, stream, isActive) {
    Array.from(this.listeners)
      .filter(listener => listener.cameraId === cameraId)
      .forEach(listener => {
        try {
          listener.callback(stream, isActive);
        } catch (error) {
          console.error('WebcamManager: Error in listener callback:', error);
        }
      });
  }

  // Get current stream info
  getCurrentStreamInfo() {
    if (!this.activeStream) {
      return null;
    }
    
    const videoTrack = this.activeStream.getVideoTracks()[0];
    if (!videoTrack) {
      return null;
    }
    
    const settings = videoTrack.getSettings();
    return {
      cameraId: this.activeCamera,
      deviceId: settings.deviceId,
      width: settings.width,
      height: settings.height,
      frameRate: settings.frameRate,
      facingMode: settings.facingMode
    };
  }

  // Reset all caches and reset state
  reset() {
    this.stopWebcam();
    this.deviceCache.clear();
    this.fallbackAttempts.clear();
    this.requestQueue.clear();
    this.listeners.clear();
  }
}

// Create a singleton instance
const webcamManager = new WebcamManager();

export default webcamManager; 