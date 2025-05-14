const axios = require('axios');

class MLService {
    constructor() {
        this.baseURL = process.env.ML_SERVICE_URL || 'http://localhost:5001';
        console.log('ML Service initialized with URL:', this.baseURL);
        
        // Configure timeout options
        this.axiosConfig = {
            timeout: 10000, // 10-second timeout
        };
    }

    async detectAnomaly(frameData) {
        try {
            console.log('Sending frame to ML service for anomaly detection');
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
