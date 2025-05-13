const axios = require('axios');

class MLService {
    constructor() {
        this.baseURL = process.env.ML_SERVICE_URL || 'http://localhost:5001';
        console.log('ML Service initialized with URL:', this.baseURL);
    }

    async detectAnomaly(frameData) {
        try {
            console.log('Sending frame to ML service for violence detection');
            const response = await axios.post(`${this.baseURL}/detect`, {
                frame: frameData
            });
            console.log('Received response from ML service:', response.data);
            return response.data;
        } catch (error) {
            console.error('ML Service Error:', error.message);
            if (error.response) {
                console.error('ML Service Response Error:', error.response.data);
            }
            throw new Error(`ML service error: ${error.message}`);
        }
    }

    async testDetection() {
        try {
            // Simulate an anomaly detection by using a hardcoded response
            return {
                is_anomaly: true,
                confidence: 0.85,
                type: "fighting"
            };
        } catch (error) {
            console.error('ML Service Test Error:', error.message);
            throw new Error(`ML service test error: ${error.message}`);
        }
    }

    async testVideo() {
        try {
            console.log('Testing video detection with ML service');
            const response = await axios.get(`${this.baseURL}/test-video`);
            console.log('Received test video response:', response.data);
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
