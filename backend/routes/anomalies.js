const express = require('express');
const router = express.Router();
const multer = require('multer');
const tf = require('@tensorflow/tfjs-node');
const nodemailer = require('nodemailer');
const twilio = require('twilio');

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

// Get all anomalies
router.get('/', (req, res) => {
  res.json(anomalies);
});

// Get anomalies by camera
router.get('/camera/:cameraId', (req, res) => {
  const cameraAnomalies = anomalies.filter(a => a.cameraId === parseInt(req.params.cameraId));
  res.json(cameraAnomalies);
});

// Get single anomaly
router.get('/:id', (req, res) => {
  const anomaly = anomalies.find(a => a.id === parseInt(req.params.id));
  if (!anomaly) return res.status(404).json({ message: 'Anomaly not found' });
  res.json(anomaly);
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

// Update anomaly status
router.patch('/:id', (req, res) => {
  const anomaly = anomalies.find(a => a.id === parseInt(req.params.id));
  if (!anomaly) return res.status(404).json({ message: 'Anomaly not found' });

  anomaly.status = req.body.status || anomaly.status;
  res.json(anomaly);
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

module.exports = router; 