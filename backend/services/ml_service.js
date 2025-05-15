const axios = require('axios');

class MLService {
    constructor() {
        this.baseURL = process.env.ML_SERVICE_URL || 'http://localhost:5001';
        console.log('ML Service initialized with URL:', this.baseURL);
        
        // Configure timeout options with increased timeout for video processing
        this.axiosConfig = {
            timeout: 60000, // 60-second timeout to match Flask server
        };
        
        // Initialize frame buffer for batch processing
        this.frameBuffers = new Map(); // Map of cameraId -> frame buffer
    }

    // Add frame to buffer and return full buffer if it reaches 16 frames
    addFrameToBuffer(frameData, cameraId) {
        const bufferKey = cameraId || 'default';
        
        if (!this.frameBuffers.has(bufferKey)) {
            this.frameBuffers.set(bufferKey, []);
        }
        
        const buffer = this.frameBuffers.get(bufferKey);
        buffer.push(frameData);
        
        // Keep only the most recent 16 frames
        if (buffer.length > 16) {
            buffer.shift();
        }
        
        return buffer.length === 16 ? buffer : null;
    }
    
    // Clear half of the buffer (8 frames) for sliding window approach
    clearHalfBuffer(cameraId) {
        const bufferKey = cameraId || 'default';
        
        if (this.frameBuffers.has(bufferKey)) {
            const buffer = this.frameBuffers.get(bufferKey);
            // Keep only the last 8 frames
            this.frameBuffers.set(bufferKey, buffer.slice(8));
        }
    }

    async detectAnomalyBatch(frameBuffer, cameraId) {
        try {
            if (frameBuffer.length !== 16) {
                console.log(`Warning: Frame buffer size ${frameBuffer.length} is not 16 frames. MoviNet requires exactly 16 frames.`);
            }
            
            console.log(`Sending batch of ${frameBuffer.length} frames to ML service for anomaly detection`);
            
            // Send the entire frame buffer to the ML service
            const response = await axios.post(`${this.baseURL}/detect-batch`, {
                frames: frameBuffer
            }, this.axiosConfig);
            
            console.log('Received batch response from ML service:', JSON.stringify({
                is_anomaly: response.data.is_anomaly,
                confidence: response.data.confidence,
                type: response.data.type,
                event_type: response.data.event_type,
                severity_level: response.data.severity_level,
                has_bounding_box: !!response.data.bounding_box
            }));
            
            // After successful analysis, clear half the buffer for overlap
            this.clearHalfBuffer(cameraId);
            
            // Return enriched response
            return {
                is_anomaly: response.data.is_anomaly,
                confidence: response.data.confidence,
                type: response.data.type,
                bounding_box: response.data.bounding_box,
                severity_level: response.data.severity_level,
                event_type: response.data.event_type
            };
        } catch (error) {
            console.error('ML Service Batch Analysis Error:', error.message);
            if (error.response) {
                console.error('ML Service Response Error:', error.response.data);
            }
            
            // Return a fallback value on error
            return {
                is_anomaly: false,
                confidence: 0,
                type: 'unknown',
                bounding_box: null,
                severity_level: 'low',
                event_type: 'normal'
            };
        }
    }

    async detectAnomaly(frameData, cameraId) {
        try {
            // Add frame to buffer
            const fullBuffer = this.addFrameToBuffer(frameData, cameraId);
            
            // If we have a full buffer, do batch detection
            if (fullBuffer) {
                return await this.detectAnomalyBatch(fullBuffer, cameraId);
            }
            
            // Otherwise use the legacy single-frame endpoint
            console.log('Buffer not full yet, using single-frame detection');
            const response = await axios.post(`${this.baseURL}/detect`, {
                frame: frameData
            }, this.axiosConfig);
            
            console.log('Received response from ML service:', JSON.stringify({
                is_anomaly: response.data.is_anomaly,
                confidence: response.data.confidence,
                type: response.data.type,
                event_type: response.data.event_type,
                severity_level: response.data.severity_level,
                has_bounding_box: !!response.data.bounding_box
            }));
            
            // Return enriched response
            return {
                is_anomaly: response.data.is_anomaly,
                confidence: response.data.confidence,
                type: response.data.type,
                bounding_box: response.data.bounding_box,
                severity_level: response.data.severity_level,
                event_type: response.data.event_type
            };
        } catch (error) {
            console.error('ML Service Error:', error.message);
            if (error.response) {
                console.error('ML Service Response Error:', error.response.data);
            }
            
            // Return a fallback value on error
            return {
                is_anomaly: false,
                confidence: 0,
                type: 'unknown',
                bounding_box: null,
                severity_level: 'low',
                event_type: 'normal'
            };
        }
    }

    async testDetection() {
        try {
            // Test the ML service with a simulated response
            return {
                is_anomaly: true,
                confidence: 0.85,
                type: "fighting",
                bounding_box: [100, 100, 300, 300],
                severity_level: "high",
                event_type: "violence"
            };
        } catch (error) {
            console.error('ML Service Test Error:', error.message);
            throw new Error(`ML service test error: ${error.message}`);
        }
    }

    async testVideo() {
        try {
            console.log('Testing video detection with ML service');
            const response = await axios.get(`${this.baseURL}/test-video`, this.axiosConfig);
            console.log('Received test video response with', response.data.results.length, 'results');
            return response.data;
        } catch (error) {
            console.error('ML Service Test Video Error:', error.message);
            if (error.response) {
                console.error('ML Service Response Error:', error.response.data);
            }
            throw new Error(`ML service test video error: ${error.message}`);
        }
    }
}

module.exports = new MLService();
