const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Message = require('../models/Message');
const Anomaly = require('../models/Anomaly');
const mongoose = require('mongoose');

// @route   POST api/messages
// @desc    Send a new message
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const {
      receivers,
      targetRoles,
      subject,
      content,
      priority,
      category,
      relatedAnomaly,
      relatedArea,
      requiresAcknowledgment,
      isFromCentralCommand
    } = req.body;

    // Validate input
    if (!subject || !content) {
      return res.status(400).json({ msg: 'Subject and content are required' });
    }

    // Check if user has permission to send from central command
    if (isFromCentralCommand && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to send messages from central command' });
    }

    // Create a new message
    const newMessage = new Message({
      sender: req.user.id,
      subject,
      content,
      priority: priority || 'normal',
      category: category || 'general',
      requiresAcknowledgment: !!requiresAcknowledgment,
      isFromCentralCommand: !!isFromCentralCommand
    });

    // Add receivers if specified
    if (receivers && receivers.length > 0) {
      // Validate that receivers exist
      const existingUsers = await User.find({ _id: { $in: receivers } }).select('_id');
      const existingUserIds = existingUsers.map(user => user._id.toString());
      
      newMessage.receivers = receivers
        .filter(id => existingUserIds.includes(id))
        .map(id => ({ user: id }));
    }

    // Add target roles if specified
    if (targetRoles && targetRoles.length > 0) {
      newMessage.targetRoles = targetRoles;
    }

    // Add related anomaly if specified
    if (relatedAnomaly) {
      const anomaly = await Anomaly.findById(relatedAnomaly);
      if (anomaly) {
        newMessage.relatedAnomaly = relatedAnomaly;
      }
    }

    // Add related area if specified
    if (relatedArea) {
      newMessage.relatedArea = relatedArea;
    }

    await newMessage.save();

    // Populate sender info for response
    await newMessage.populate('sender', 'username firstName lastName role');

    res.status(201).json({
      msg: 'Message sent successfully',
      message: newMessage
    });
  } catch (err) {
    console.error('Error sending message:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/messages
// @desc    Get all messages for current user
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { limit = 50, skip = 0, category, priority, unreadOnly = false } = req.query;

    // Build query for messages where user is either:
    // 1. A direct receiver
    // 2. Has a role that matches targetRoles
    const query = {
      $or: [
        { 'receivers.user': mongoose.Types.ObjectId(req.user.id) },
        { targetRoles: req.user.role }
      ]
    };

    // Add filters
    if (category) {
      query.category = category;
    }

    if (priority) {
      query.priority = priority;
    }

    // Handle unread only filter
    if (unreadOnly === 'true') {
      query['receivers'] = {
        $elemMatch: {
          user: mongoose.Types.ObjectId(req.user.id),
          readAt: { $exists: false }
        }
      };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .populate('sender', 'username firstName lastName role')
      .populate('relatedAnomaly', 'type location timestamp status');

    // Get total count for pagination
    const total = await Message.countDocuments(query);

    res.json({
      messages,
      pagination: {
        total,
        limit: parseInt(limit),
        skip: parseInt(skip)
      }
    });
  } catch (err) {
    console.error('Error fetching messages:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/messages/sent
// @desc    Get all messages sent by current user
// @access  Private
router.get('/sent', auth, async (req, res) => {
  try {
    const { limit = 50, skip = 0, category, priority } = req.query;

    // Build query for messages sent by user
    const query = { sender: req.user.id };

    // Add filters
    if (category) {
      query.category = category;
    }

    if (priority) {
      query.priority = priority;
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .populate('receivers.user', 'username firstName lastName role')
      .populate('relatedAnomaly', 'type location timestamp status');

    // Get total count for pagination
    const total = await Message.countDocuments(query);

    res.json({
      messages,
      pagination: {
        total,
        limit: parseInt(limit),
        skip: parseInt(skip)
      }
    });
  } catch (err) {
    console.error('Error fetching sent messages:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET api/messages/:id
// @desc    Get a message by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id)
      .populate('sender', 'username firstName lastName role')
      .populate('receivers.user', 'username firstName lastName role')
      .populate('relatedAnomaly', 'type location timestamp status')
      .populate('acknowledgments.user', 'username firstName lastName role');

    if (!message) {
      return res.status(404).json({ msg: 'Message not found' });
    }

    // Check if user has access to this message
    const isReceiver = message.receivers.some(r => r.user._id.toString() === req.user.id);
    const isTargetRole = message.targetRoles && message.targetRoles.includes(req.user.role);
    const isSender = message.sender._id.toString() === req.user.id;

    if (!isReceiver && !isTargetRole && !isSender && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to view this message' });
    }

    // Mark as read if user is a receiver and message is unread
    if (isReceiver) {
      const receiverIndex = message.receivers.findIndex(
        r => r.user._id.toString() === req.user.id && !r.readAt
      );
      
      if (receiverIndex !== -1) {
        message.receivers[receiverIndex].readAt = new Date();
        await message.save();
      }
    }

    res.json(message);
  } catch (err) {
    console.error('Error fetching message:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST api/messages/:id/acknowledge
// @desc    Acknowledge a message
// @access  Private
router.post('/:id/acknowledge', auth, async (req, res) => {
  try {
    const { notes } = req.body;
    const message = await Message.findById(req.params.id);

    if (!message) {
      return res.status(404).json({ msg: 'Message not found' });
    }

    // Check if user has access to this message
    const isReceiver = message.receivers.some(r => r.user.toString() === req.user.id);
    const isTargetRole = message.targetRoles && message.targetRoles.includes(req.user.role);

    if (!isReceiver && !isTargetRole && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to acknowledge this message' });
    }

    // Check if message requires acknowledgment
    if (!message.requiresAcknowledgment) {
      return res.status(400).json({ msg: 'This message does not require acknowledgment' });
    }

    // Check if user has already acknowledged
    const alreadyAcknowledged = message.acknowledgments.some(
      a => a.user.toString() === req.user.id
    );

    if (alreadyAcknowledged) {
      return res.status(400).json({ msg: 'You have already acknowledged this message' });
    }

    // Add acknowledgment
    message.acknowledgments.push({
      user: req.user.id,
      acknowledgedAt: new Date(),
      notes: notes || ''
    });

    await message.save();

    res.json({
      msg: 'Message acknowledged successfully',
      message
    });
  } catch (err) {
    console.error('Error acknowledging message:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   DELETE api/messages/:id
// @desc    Delete a message
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);

    if (!message) {
      return res.status(404).json({ msg: 'Message not found' });
    }

    // Only sender or admin can delete a message
    if (message.sender.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ msg: 'Not authorized to delete this message' });
    }

    await message.remove();

    res.json({ msg: 'Message deleted successfully' });
  } catch (err) {
    console.error('Error deleting message:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router; 