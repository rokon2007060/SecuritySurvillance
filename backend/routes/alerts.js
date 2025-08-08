const express = require('express');
const router = express.Router();
const Anomaly = require('../models/Anomaly');
const Camera = require('../models/Camera');
const User = require('../models/User');
const NotificationService = require('../services/notification_service');
const AnomalyLog = require('../models/AnomalyLog');
const auth = require('../middleware/auth');

// TEMPORARY: Test endpoint to verify anomalies (NO AUTH for testing)
router.get('/test-fetch', async (req, res) => {
    try {
        console.log('Testing anomaly fetch with new virtual fields...');
        
        // Get latest anomalies with proper population
        const anomalies = await Anomaly.find()
            .sort({ timestamp: -1 })
            .limit(5)
            .populate('cameraId', 'name location')
            .lean();

        // Transform data for frontend compatibility
        const transformedAnomalies = anomalies.map(anomaly => ({
            ...anomaly,
            // Map virtual fields manually since lean() doesn't include virtuals
            severityLevel: anomaly.severity,
            createdAt: anomaly.timestamp,
            frameData: anomaly.snapshot ? anomaly.snapshot.imageUrl : null,
            cameraName: anomaly.cameraId ? anomaly.cameraId.name : 'Unknown Camera',
            eventType: anomaly.type,
            location: anomaly.location ? 
                (anomaly.location.description || 'Unknown Location') : 
                (anomaly.cameraId && anomaly.cameraId.location ? anomaly.cameraId.location : 'Unknown Location')
        }));

        console.log(`Returning ${transformedAnomalies.length} anomalies with field mappings`);
        res.json(transformedAnomalies);

    } catch (error) {
        console.error('Error in test fetch:', error);
        res.status(500).json({
            error: 'Test fetch failed',
            details: error.message
        });
    }
});

// TEMPORARY: Simple test route without notifications
router.post('/test-simple', async (req, res) => {
    try {
        const { 
            camera_id, 
            type, 
            confidence, 
            severity, 
            timestamp, 
            frame_data 
        } = req.body;

        console.log(`Simple test alert received for camera ${camera_id}: ${type} (confidence: ${confidence}, severity: ${severity})`);

        // Get camera information
        const camera = await Camera.findById(camera_id);
        if (!camera) {
            console.error(`Camera not found: ${camera_id}`);
            return res.status(404).json({ error: 'Camera not found' });
        }

        // Create anomaly record - SIMPLIFIED
        const anomaly = new Anomaly({
            cameraId: camera_id,
            type: type,
            confidence: parseFloat(confidence),
            severity: severity,
            status: 'new',
            timestamp: new Date(timestamp || Date.now())
        });

        await anomaly.save();
        console.log(`Simple test anomaly saved with ID: ${anomaly._id}`);

        // Return success response WITHOUT notifications
        res.json({
            success: true,
            anomaly_id: anomaly._id,
            message: 'Simple test alert saved to database'
        });

    } catch (error) {
        console.error('Error in simple test alert:', error);
        res.status(500).json({
            error: 'Internal server error in simple test',
            details: error.message
        });
    }
});

// Violence detection alert endpoint (called by ML service)
router.post('/violence', async (req, res) => {
    try {
        const { 
            camera_id, 
            type, 
            confidence, 
            severity, 
            timestamp, 
            frame_data 
        } = req.body;

        console.log(`Violence alert received for camera ${camera_id}: ${type} (confidence: ${confidence}, severity: ${severity})`);

        // Validate required fields
        if (!camera_id || !type || confidence === undefined || !severity) {
            return res.status(400).json({
                error: 'Missing required fields: camera_id, type, confidence, severity'
            });
        }

        // Get camera information
        const camera = await Camera.findById(camera_id);
        if (!camera) {
            console.error(`Camera not found: ${camera_id}`);
            return res.status(404).json({ error: 'Camera not found' });
        }

        // Create anomaly record
        const anomaly = new Anomaly({
            cameraId: camera_id,
            type: type,
            confidence: parseFloat(confidence),
            severity: severity, // FIXED: Use 'severity' not 'severityLevel' to match schema
            status: 'new',
            timestamp: new Date(timestamp || Date.now()),
            snapshot: {
                imageUrl: frame_data
            },
            location: {
                description: camera.location || 'Unknown'
            }
        });

        await anomaly.save();
        console.log(`Anomaly created with ID: ${anomaly._id}`);

        // Create anomaly log entry - skip if no userId available for system alerts
        // Note: AnomalyLog requires userId, so we'll skip logging for system-generated alerts
        // or create a system user for this purpose
        
        // Create a system user ID for logging (you might want to create an actual system user)
        // For now, we'll skip the log to avoid validation errors
        console.log('Anomaly log skipped - no system user configured for ML service alerts');

        // Find users to notify based on camera assignment and severity
        const usersToNotify = await findUsersForNotification(camera_id, severity);
        
        console.log(`Found ${usersToNotify.length} users to notify for violence alert`);

        // Send notifications to all relevant users
        const notificationPromises = usersToNotify.map(user => 
            NotificationService.sendAnomalyAlertToUser(anomaly, user)
        );

        // Wait for all notifications to complete
        const notificationResults = await Promise.allSettled(notificationPromises);
        
        // Log notification results
        let successCount = 0;
        let failureCount = 0;
        
        notificationResults.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                successCount++;
                console.log(`Notification sent successfully to user: ${usersToNotify[index].username}`);
            } else {
                failureCount++;
                console.error(`Notification failed for user: ${usersToNotify[index].username}`, result.reason);
            }
        });

        // Send escalation alert if high severity and admin notification enabled
        if (severity === 'high' || severity === 'critical') {
            try {
                await sendEscalationAlert(anomaly, usersToNotify);
                console.log('Escalation alert sent for high severity violence');
            } catch (escalationError) {
                console.error('Failed to send escalation alert:', escalationError);
            }
        }

        // Return success response
        res.json({
            success: true,
            anomaly_id: anomaly._id,
            notifications_sent: successCount,
            notifications_failed: failureCount,
            users_notified: usersToNotify.length,
            message: 'Violence alert processed and notifications sent'
        });

    } catch (error) {
        console.error('Error processing violence alert:', error);
        res.status(500).json({
            error: 'Internal server error processing violence alert',
            details: error.message
        });
    }
});

// Test alert endpoints for admin testing
router.post('/test-alert', auth, async (req, res) => {
    try {
        const { 
            camera_id, 
            alert_type = 'violence',
            severity = 'high',
            confidence = 0.85,
            test_message = 'This is a test alert',
            target_users = 'all' // 'all', 'camera_specific', 'role_specific'
        } = req.body;

        console.log(`🧪 Test alert triggered by ${req.user.username}: ${alert_type} (severity: ${severity})`);

        // Validate camera if provided
        let camera = null;
        if (camera_id) {
            camera = await Camera.findById(camera_id);
            if (!camera) {
                return res.status(404).json({ error: 'Camera not found' });
            }
        }

        // Create test anomaly record
        const anomaly = new Anomaly({
            cameraId: camera_id || 'test_camera',
            type: alert_type,
            confidence: parseFloat(confidence),
            severity: severity,
            status: 'new',
            timestamp: new Date(),
            snapshot: {
                imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
            },
            location: {
                description: camera ? camera.location : 'Test Location'
            },
            isTestAlert: true,
            testMessage: test_message,
            triggeredBy: req.user._id
        });

        await anomaly.save();
        console.log(`Test anomaly saved with ID: ${anomaly._id}`);

        // Find users to notify based on test parameters
        let usersToNotify = [];
        
        if (target_users === 'all') {
            // Notify all active users
            usersToNotify = await User.find({ status: 'active' });
        } else if (target_users === 'camera_specific' && camera_id) {
            // Notify users assigned to this camera
            usersToNotify = await User.find({
                status: 'active',
                'cameraAssignments.camera': camera_id
            });
        } else if (target_users === 'role_specific') {
            // Notify users based on severity and role
            usersToNotify = await findUsersForNotification(camera_id, severity);
        } else {
            // Default: notify admins and security officers
            usersToNotify = await User.find({
                status: 'active',
                role: { $in: ['admin', 'security_officer'] }
            });
        }

        console.log(`Found ${usersToNotify.length} users to notify for test alert`);

        // Send test notifications
        const notificationPromises = usersToNotify.map(user => 
            NotificationService.sendAnomalyAlertToUser(anomaly, user, true) // true = isTestAlert
        );

        const notificationResults = await Promise.allSettled(notificationPromises);
        
        let successCount = 0;
        let failureCount = 0;
        
        notificationResults.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                successCount++;
                console.log(`Test notification sent successfully to user: ${usersToNotify[index].username}`);
            } else {
                failureCount++;
                console.error(`Test notification failed for user: ${usersToNotify[index].username}`, result.reason);
            }
        });

        // Emit real-time test alert
        const io = req.app.get('io');
        if (io) {
            io.emit('test_alert', {
                type: 'test_alert',
                anomaly: anomaly,
                triggeredBy: {
                    id: req.user._id,
                    username: req.user.username,
                    role: req.user.role
                },
                message: test_message,
                timestamp: new Date()
            });
        }

        res.json({
            success: true,
            anomaly_id: anomaly._id,
            notifications_sent: successCount,
            notifications_failed: failureCount,
            users_notified: usersToNotify.length,
            message: `Test alert sent successfully to ${successCount} users`
        });

    } catch (error) {
        console.error('Error processing test alert:', error);
        res.status(500).json({
            error: 'Internal server error processing test alert',
            details: error.message
        });
    }
});

// Test alert by camera
router.post('/test-alert/camera/:cameraId', auth, async (req, res) => {
    try {
        const { cameraId } = req.params;
        const { 
            alert_type = 'violence',
            severity = 'high',
            confidence = 0.85,
            test_message = 'Camera-specific test alert'
        } = req.body;

        console.log(`🧪 Camera-specific test alert triggered by ${req.user.username} for camera ${cameraId}`);

        // Validate camera
        const camera = await Camera.findById(cameraId);
        if (!camera) {
            return res.status(404).json({ error: 'Camera not found' });
        }

        // Create test anomaly
        const anomaly = new Anomaly({
            cameraId: cameraId,
            type: alert_type,
            confidence: parseFloat(confidence),
            severity: severity,
            status: 'new',
            timestamp: new Date(),
            snapshot: {
                imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
            },
            location: {
                description: camera.location || 'Unknown Location'
            },
            isTestAlert: true,
            testMessage: test_message,
            triggeredBy: req.user._id
        });

        await anomaly.save();

        // Find users assigned to this camera
        const usersToNotify = await User.find({
            status: 'active',
            'cameraAssignments.camera': cameraId
        });

        console.log(`Found ${usersToNotify.length} users assigned to camera ${cameraId}`);

        // Send notifications
        const notificationPromises = usersToNotify.map(user => 
            NotificationService.sendAnomalyAlertToUser(anomaly, user, true)
        );

        const notificationResults = await Promise.allSettled(notificationPromises);
        
        let successCount = 0;
        notificationResults.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                successCount++;
            }
        });

        // Emit real-time alert
        const io = req.app.get('io');
        if (io) {
            io.emit('camera_test_alert', {
                type: 'camera_test_alert',
                cameraId: cameraId,
                anomaly: anomaly,
                triggeredBy: {
                    id: req.user._id,
                    username: req.user.username,
                    role: req.user.role
                },
                message: test_message,
                timestamp: new Date()
            });
        }

        res.json({
            success: true,
            anomaly_id: anomaly._id,
            notifications_sent: successCount,
            users_notified: usersToNotify.length,
            camera_name: camera.name,
            message: `Camera-specific test alert sent to ${successCount} users`
        });

    } catch (error) {
        console.error('Error processing camera test alert:', error);
        res.status(500).json({
            error: 'Internal server error processing camera test alert',
            details: error.message
        });
    }
});

// Test alert by user role
router.post('/test-alert/role/:role', auth, async (req, res) => {
    try {
        const { role } = req.params;
        const { 
            alert_type = 'violence',
            severity = 'high',
            confidence = 0.85,
            test_message = 'Role-specific test alert'
        } = req.body;

        console.log(`🧪 Role-specific test alert triggered by ${req.user.username} for role ${role}`);

        // Validate role
        const validRoles = ['admin', 'security_officer', 'operator', 'gatekeeper'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: 'Invalid role specified' });
        }

        // Create test anomaly
        const anomaly = new Anomaly({
            cameraId: 'test_camera',
            type: alert_type,
            confidence: parseFloat(confidence),
            severity: severity,
            status: 'new',
            timestamp: new Date(),
            snapshot: {
                imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
            },
            location: {
                description: 'Test Location'
            },
            isTestAlert: true,
            testMessage: test_message,
            triggeredBy: req.user._id
        });

        await anomaly.save();

        // Find users with specified role
        const usersToNotify = await User.find({
            status: 'active',
            role: role
        });

        console.log(`Found ${usersToNotify.length} users with role ${role}`);

        // Send notifications
        const notificationPromises = usersToNotify.map(user => 
            NotificationService.sendAnomalyAlertToUser(anomaly, user, true)
        );

        const notificationResults = await Promise.allSettled(notificationPromises);
        
        let successCount = 0;
        notificationResults.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value) {
                successCount++;
            }
        });

        // Emit real-time alert
        const io = req.app.get('io');
        if (io) {
            io.emit('role_test_alert', {
                type: 'role_test_alert',
                role: role,
                anomaly: anomaly,
                triggeredBy: {
                    id: req.user._id,
                    username: req.user.username,
                    role: req.user.role
                },
                message: test_message,
                timestamp: new Date()
            });
        }

        res.json({
            success: true,
            anomaly_id: anomaly._id,
            notifications_sent: successCount,
            users_notified: usersToNotify.length,
            target_role: role,
            message: `Role-specific test alert sent to ${successCount} users with role ${role}`
        });

    } catch (error) {
        console.error('Error processing role test alert:', error);
        res.status(500).json({
            error: 'Internal server error processing role test alert',
            details: error.message
        });
    }
});

// Get test alert history
router.get('/test-alerts', auth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const testAlerts = await Anomaly.find({ isTestAlert: true })
            .sort({ timestamp: -1 })
            .skip(skip)
            .limit(limit)
            .populate('cameraId', 'name location')
            .populate('triggeredBy', 'username role');

        const totalTestAlerts = await Anomaly.countDocuments({ isTestAlert: true });

        res.json({
            testAlerts,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalTestAlerts / limit),
                totalTestAlerts,
                limit
            }
        });

    } catch (error) {
        console.error('Error fetching test alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all alerts (admin endpoint)
router.get('/', auth, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const alerts = await Anomaly.find()
            .sort({ timestamp: -1 })
            .skip(skip)
            .limit(limit)
            .populate('cameraId', 'name location');

        const totalAlerts = await Anomaly.countDocuments();

        res.json({
            alerts,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalAlerts / limit),
                totalAlerts,
                limit
            }
        });

    } catch (error) {
        console.error('Error fetching alerts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get alert by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const alert = await Anomaly.findById(req.params.id)
            .populate('cameraId', 'name location');

        if (!alert) {
            return res.status(404).json({ error: 'Alert not found' });
        }

        res.json(alert);

    } catch (error) {
        console.error('Error fetching alert:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Mark alert as reviewed
router.put('/:id/review', auth, async (req, res) => {
    try {
        const alert = await Anomaly.findById(req.params.id);
        
        if (!alert) {
            return res.status(404).json({ error: 'Alert not found' });
        }

        alert.reviewed = true;
        alert.reviewedBy = req.user.id;
        alert.reviewedAt = new Date();
        alert.status = 'reviewed';

        await alert.save();

        // Log the review action
        const anomalyLog = new AnomalyLog({
            anomalyId: alert._id,
            userId: req.user.id,
            action: 'reviewed',
            details: {
                reviewedBy: req.user.username,
                reviewedAt: new Date()
            },
            timestamp: new Date()
        });

        await anomalyLog.save();

        res.json({ success: true, message: 'Alert marked as reviewed' });

    } catch (error) {
        console.error('Error reviewing alert:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Helper function to find users for notification
async function findUsersForNotification(cameraId, severityLevel) {
    try {
        const camera = await Camera.findById(cameraId);
        if (!camera) {
            console.log(`Camera not found: ${cameraId}`);
            return [];
        }
        
        // Query different users based on severity
        let userQuery = { status: 'active' };
        
        if (severityLevel === 'high' || severityLevel === 'critical') {
            // For high severity, include admins and users assigned to this camera
            userQuery.$or = [
                { role: 'admin' },
                { role: 'security_officer' },
                { 'cameraAssignments.camera': cameraId }
            ];
        } else if (severityLevel === 'medium') {
            // For medium severity, only notify directly assigned users and security officers
            userQuery.$or = [
                { role: 'security_officer' },
                { 'cameraAssignments.camera': cameraId }
            ];
        } else {
            // For low severity, only notify operators assigned to this camera
            userQuery.$or = [
                { role: 'security_officer', 'preferences.alertMinSeverity': 'low' },
                { role: 'operator', 'cameraAssignments.camera': cameraId }
            ];
        }
        
        const users = await User.find(userQuery);
        return users;
        
    } catch (error) {
        console.error('Error finding users for notification:', error);
        return [];
    }
}

// Helper function to send escalation alert
async function sendEscalationAlert(anomaly, usersToNotify) {
    try {
        // Find admin users for escalation
        const adminUsers = await User.find({ 
            role: 'admin', 
            status: 'active' 
        });

        // Send escalation alerts to admins
        const escalationPromises = adminUsers.map(admin => 
            NotificationService.sendEscalationAlert(anomaly, admin, 2, 'urgent')
        );

        await Promise.allSettled(escalationPromises);
        
        console.log(`Escalation alerts sent to ${adminUsers.length} admin users`);
        
    } catch (error) {
        console.error('Error sending escalation alert:', error);
        throw error;
    }
}

module.exports = router; 