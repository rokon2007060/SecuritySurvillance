import webcamManager from './webcamManager';

/**
 * Webcam Recording Service
 * 
 * Integrates webcamManager.js methodology with backend recording system
 * Provides browser-based webcam access as a fallback for recording
 */
class WebcamRecordingService {
  constructor() {
    this.activeRecordings = new Map();
    this.streamConnections = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize the webcam recording service
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('⚠️ Webcam recording service already initialized');
      return;
    }

    console.log('📹 Initializing Webcam Recording Service...');
    this.isInitialized = true;
    console.log('✅ Webcam Recording Service initialized');
  }

  /**
   * Start browser-based webcam recording for a camera
   */
  async startBrowserWebcamRecording(cameraId, options = {}) {
    try {
      console.log(`📹 Starting browser webcam recording for camera ${cameraId}`);

      // Check if already recording
      if (this.activeRecordings.has(cameraId)) {
        console.log(`⚠️ Browser webcam recording already active for camera ${cameraId}`);
        return this.activeRecordings.get(cameraId);
      }

      // Request webcam access using webcamManager
      const stream = await webcamManager.requestWebcam(cameraId);
      
      if (!stream) {
        throw new Error('Failed to get webcam stream');
      }

      // Create recording session
      const recordingSession = {
        cameraId,
        stream,
        startTime: new Date(),
        isRecording: true,
        options
      };

      this.activeRecordings.set(cameraId, recordingSession);

      // Send stream to backend for recording
      await this.sendStreamToBackend(cameraId, stream);

      console.log(`✅ Browser webcam recording started for camera ${cameraId}`);
      return recordingSession;

    } catch (error) {
      console.error(`❌ Error starting browser webcam recording for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Send webcam stream to backend for recording
   */
  async sendStreamToBackend(cameraId, stream) {
    try {
      console.log(`📡 Sending webcam stream to backend for camera ${cameraId}`);

      // Create MediaRecorder to capture stream
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8'
      });

      const chunks = [];
      
      mediaRecorder.ondataavailable = async (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
          
          // Send chunk to backend
          await this.sendChunkToBackend(cameraId, event.data);
        }
      };

      mediaRecorder.onstop = () => {
        console.log(`⏹️ MediaRecorder stopped for camera ${cameraId}`);
      };

      mediaRecorder.onerror = (error) => {
        console.error(`❌ MediaRecorder error for camera ${cameraId}:`, error);
      };

      // Start recording
      mediaRecorder.start(1000); // Send data every second

      // Store connection
      this.streamConnections.set(cameraId, {
        mediaRecorder,
        stream
      });

      console.log(`✅ Stream connection established for camera ${cameraId}`);

    } catch (error) {
      console.error(`❌ Error sending stream to backend for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Send video chunk to backend
   */
  async sendChunkToBackend(cameraId, chunk) {
    try {
      const formData = new FormData();
      formData.append('videoChunk', chunk, `chunk_${Date.now()}.webm`);
      formData.append('cameraId', cameraId);
      formData.append('timestamp', new Date().toISOString());

      const response = await fetch(`/api/camera-management/${cameraId}/webcam/browser/stream`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Backend responded with status: ${response.status}`);
      }

      const result = await response.json();
      console.log(`📡 Chunk sent to backend for camera ${cameraId}:`, result);

    } catch (error) {
      console.error(`❌ Error sending chunk to backend for camera ${cameraId}:`, error);
      // Don't throw here to avoid stopping the recording
    }
  }

  /**
   * Stop browser webcam recording
   */
  async stopBrowserWebcamRecording(cameraId) {
    try {
      console.log(`⏹️ Stopping browser webcam recording for camera ${cameraId}`);

      const recording = this.activeRecordings.get(cameraId);
      if (!recording) {
        console.log(`⚠️ No active browser webcam recording found for camera ${cameraId}`);
        return;
      }

      // Stop MediaRecorder
      const connection = this.streamConnections.get(cameraId);
      if (connection && connection.mediaRecorder) {
        connection.mediaRecorder.stop();
      }

      // Stop webcam stream
      if (recording.stream) {
        recording.stream.getTracks().forEach(track => track.stop());
      }

      // Clean up
      this.activeRecordings.delete(cameraId);
      this.streamConnections.delete(cameraId);

      console.log(`✅ Browser webcam recording stopped for camera ${cameraId}`);

    } catch (error) {
      console.error(`❌ Error stopping browser webcam recording for camera ${cameraId}:`, error);
      throw error;
    }
  }

  /**
   * Get browser webcam recording status
   */
  getBrowserWebcamRecordingStatus(cameraId) {
    const recording = this.activeRecordings.get(cameraId);
    if (!recording) {
      return null;
    }

    return {
      cameraId: recording.cameraId,
      isRecording: recording.isRecording,
      startTime: recording.startTime,
      duration: Date.now() - recording.startTime.getTime()
    };
  }

  /**
   * Check if browser webcam is available
   */
  async checkBrowserWebcamAvailability() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter(device => device.kind === 'videoinput');
      
      return {
        available: videoInputs.length > 0,
        deviceCount: videoInputs.length,
        devices: videoInputs
      };
    } catch (error) {
      console.error('❌ Error checking browser webcam availability:', error);
      return {
        available: false,
        deviceCount: 0,
        devices: [],
        error: error.message
      };
    }
  }

  /**
   * Get all active browser webcam recordings
   */
  getActiveBrowserWebcamRecordings() {
    const recordings = [];
    for (const [cameraId, recording] of this.activeRecordings) {
      recordings.push({
        cameraId,
        isRecording: recording.isRecording,
        startTime: recording.startTime,
        duration: Date.now() - recording.startTime.getTime()
      });
    }
    return recordings;
  }

  /**
   * Clean up all resources
   */
  cleanup() {
    console.log('🧹 Cleaning up webcam recording service...');
    
    // Stop all active recordings
    for (const [cameraId, recording] of this.activeRecordings) {
      this.stopBrowserWebcamRecording(cameraId);
    }

    // Reset webcamManager
    webcamManager.reset();

    this.isInitialized = false;
    console.log('✅ Webcam recording service cleaned up');
  }
}

// Create singleton instance
const webcamRecordingService = new WebcamRecordingService();

export default webcamRecordingService; 