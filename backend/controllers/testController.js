const mlService = require('../services/ml_service');

exports.testVideo = async (req, res) => {
    try {
        const response = await mlService.testVideo();
        res.json(response);
    } catch (error) {
        console.error('Test video error:', error);
        res.status(500).json({ error: error.message });
    }
}; 