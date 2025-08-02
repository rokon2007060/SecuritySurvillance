const express = require('express');
const router = express.Router();
const multer = require('multer');
const tf = require('@tensorflow/tfjs-node');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
const Anomaly = require('../models/Anomaly');
const auth = require('../middleware/auth');
const anomalyController = require('../controllers/anomalyController');
const User = require('../models/User');

// Configure email transporter (optional)
let transporter;
if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
  transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
}

// Configure Twilio client (optional)
let twilioClient;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );
}

// In-memory storage for anomalies (replace with database in production)
let anomalies = [];

// Get all anomalies with filtering (accessible by all authenticated users)
router.get('/', auth, anomalyController.getAnomalies);

// Get anomaly statistics
router.get('/stats', auth, anomalyController.getAnomalyStats);

// Get a single anomaly by ID
router.get('/:id', auth, anomalyController.getAnomalyById);

// Acknowledge an anomaly
router.post('/:id/acknowledge', auth, anomalyController.acknowledgeAnomaly);

// Escalate an anomaly  
router.post('/:id/escalate', auth, anomalyController.escalateAnomaly);

// Resolve an anomaly
router.post('/:id/resolve', auth, anomalyController.resolveAnomaly);

// Mark an anomaly as false positive
router.post('/:id/false-positive', auth, anomalyController.markFalsePositive);

// Add a comment to an anomaly
router.post('/:id/comment', auth, anomalyController.addComment);

// Get anomaly logs - temporarily remove role-based authorization
router.get('/:id/logs', auth, anomalyController.getAnomalyLogs);

// Get anomaly statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    // Get basic stats counts
    const totalCount = await Anomaly.countDocuments();
    const confirmedCount = await Anomaly.countDocuments({ status: 'confirmed' });
    const falseAlarmCount = await Anomaly.countDocuments({ status: 'false_alarm' });
    const resolvedCount = await Anomaly.countDocuments({ status: 'resolved' });
    const solvedCount = await Anomaly.countDocuments({ solved: true });
    
    // Get counts by type
    const typeStats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Get counts by camera
    const cameraStats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$cameraId',
          count: { $sum: 1 },
          cameraName: { $first: '$cameraName' },
          location: { $first: '$location' }
        }
      }
    ]);
    
    // Get histogram data by hour of day
    const hourlyStats = await Anomaly.aggregate([
      {
        $group: {
          _id: { $hour: '$timestamp' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);
    
    res.json({
      totalCount,
      confirmedCount,
      falseAlarmCount,
      resolvedCount,
      solvedCount,
      typeStats,
      cameraStats,
      hourlyStats
    });
  } catch (err) {
    console.error('Error fetching anomaly stats:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Add new anomaly
router.post('/', async (req, res) => {
  try {
    const { cameraId, type, confidence, timestamp, frame } = req.body;
    
    const newAnomaly = {
      id: anomalies.length + 1,
      cameraId,
      timestamp: timestamp || new Date().toISOString(),
      type,
      confidence,
      status: 'unresolved',
      frame
    };

    anomalies.push(newAnomaly);

    // Send notifications if configured
    try {
      await sendNotifications(newAnomaly);
    } catch (error) {
      console.error('Error sending notifications:', error);
      // Continue even if notifications fail
    }

    res.status(201).json(newAnomaly);
  } catch (error) {
    console.error('Error creating anomaly:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to send notifications
async function sendNotifications(anomaly) {
  const message = `Anomaly detected: ${anomaly.type} (Confidence: ${(anomaly.confidence * 100).toFixed(1)}%)`;

  // Send email notification if configured
  if (transporter && process.env.EMAIL_USER) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: process.env.EMAIL_USER, // Replace with actual admin email
        subject: 'Anomaly Detected',
        text: message,
        html: `
          <h2>Anomaly Detected</h2>
          <p>${message}</p>
          <p>Time: ${new Date(anomaly.timestamp).toLocaleString()}</p>
          <p>Camera ID: ${anomaly.cameraId}</p>
          <img src="${anomaly.frame}" alt="Anomaly Frame" style="max-width: 100%;" />
        `
      });
    } catch (error) {
      console.error('Error sending email:', error);
    }
  }

  // Send SMS notification if configured
  if (twilioClient && process.env.TWILIO_PHONE_NUMBER && process.env.ADMIN_PHONE_NUMBER) {
    try {
      await twilioClient.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: process.env.ADMIN_PHONE_NUMBER
      });
    } catch (error) {
      console.error('Error sending SMS:', error);
    }
  }
}

// @route    GET api/anomalies/active
// @desc     Get active anomalies for the current user
// @access   Private
router.get('/active', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    // Get anomalies assigned to the user based on role
    const anomalies = await user.getAssignedAnomalies();
    
    res.json(anomalies);
  } catch (error) {
    console.error('Error fetching active anomalies:', error);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 