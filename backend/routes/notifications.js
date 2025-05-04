const express = require('express');
const router = express.Router();

// Mock notifications data (replace with actual database model later)
let notifications = [
  {
    id: 1,
    anomalyId: 1,
    type: 'email',
    status: 'sent',
    timestamp: new Date().toISOString()
  }
];

// Get all notifications
router.get('/', (req, res) => {
  res.json(notifications);
});

// Get notifications by type
router.get('/type/:type', (req, res) => {
  const typeNotifications = notifications.filter(n => n.type === req.params.type);
  res.json(typeNotifications);
});

// Get single notification
router.get('/:id', (req, res) => {
  const notification = notifications.find(n => n.id === parseInt(req.params.id));
  if (!notification) return res.status(404).json({ message: 'Notification not found' });
  res.json(notification);
});

// Add new notification
router.post('/', (req, res) => {
  const { anomalyId, type } = req.body;
  const newNotification = {
    id: notifications.length + 1,
    anomalyId,
    type,
    status: 'pending',
    timestamp: new Date().toISOString()
  };
  notifications.push(newNotification);
  res.status(201).json(newNotification);
});

// Update notification status
router.patch('/:id', (req, res) => {
  const notification = notifications.find(n => n.id === parseInt(req.params.id));
  if (!notification) return res.status(404).json({ message: 'Notification not found' });

  notification.status = req.body.status || notification.status;
  res.json(notification);
});

module.exports = router; 