const axios = require('axios');

class MLService {
    constructor() {
        this.baseURL = process.env.ML_SERVICE_URL || 'http://localhost:5001';
        console.log('ML Service initialized with URL:', this.baseURL);
    }

    async detectAnomaly(frameData) {
        try {
            console.log('Sending frame to ML service for anomaly detection');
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
}

module.exports = new MLService();
