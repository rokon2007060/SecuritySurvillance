const nodemailer = require('nodemailer');
const twilio = require('twilio');
const User = require('../models/User');
const Notification = require('../models/Notification');

class NotificationService {
    constructor() {
        // Initialize email transporter
        this.emailTransporter = nodemailer.createTransport({
            service: process.env.EMAIL_SERVICE || 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
        
        // Initialize Twilio client if credentials are available
        if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
            this.twilioClient = twilio(
                process.env.TWILIO_ACCOUNT_SID,
                process.env.TWILIO_AUTH_TOKEN
            );
            this.twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
        }
        
        console.log('Notification service initialized');
    }

    // Generate rich HTML email template for anomaly alert
    generateAnomalyEmailTemplate(anomaly, dashboardUrl) {
        const anomalyType = anomaly.type.charAt(0).toUpperCase() + anomaly.type.slice(1).replace(/_/g, ' ');
        const severityColor = {
            low: '#28a745',
            medium: '#ffc107',
            high: '#dc3545',
            critical: '#9c1106'
        };

        return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
            <h2 style="color: #d9534f; margin-top: 0;">⚠️ Security Alert: ${anomalyType} Detected</h2>
            <p><strong>Severity:</strong> <span style="color: ${severityColor[anomaly.severityLevel] || '#ffc107'}; font-weight: bold;">${anomaly.severityLevel.toUpperCase()}</span></p>
            <p><strong>Location:</strong> ${anomaly.location}</p>
            <p><strong>Camera:</strong> ${anomaly.cameraName}</p>
            <p><strong>Time:</strong> ${this.formatTimestamp(anomaly.timestamp)}</p>
            <p><strong>Confidence:</strong> ${Math.round(anomaly.confidence * 100)}%</p>
            
            <div style="margin: 20px 0;">
                <img src="${anomaly.frameData}" alt="Anomaly Detection" style="max-width: 100%; border: 1px solid #ddd; border-radius: 4px;">
            </div>
            
            <p>Please review this alert immediately and take appropriate action.</p>
            
            <div style="margin-top: 20px;">
                <a href="${dashboardUrl}/anomalies/${anomaly._id}" style="background-color: #0275d8; color: white; padding: 10px 15px; text-decoration: none; border-radius: 4px; display: inline-block;">View Alert Details</a>
            </div>
            
            <p style="margin-top: 30px; font-size: 12px; color: #777;">
                This is an automated alert from your Security Surveillance System. Do not reply to this email.
            </p>
        </div>
        `;
    }

    // Generate rich HTML email template for escalation alert
    generateEscalationEmailTemplate(anomaly, escalationLevel, urgency, dashboardUrl) {
        const anomalyType = anomaly.type.charAt(0).toUpperCase() + anomaly.type.slice(1).replace(/_/g, ' ');
        const severityColor = {
            low: '#28a745',
            medium: '#ffc107',
            high: '#dc3545',
            critical: '#9c1106'
        };
        
        const urgencyDisplay = {
            normal: 'Normal',
            urgent: 'URGENT',
            emergency: 'EMERGENCY'
        };
        
        const urgencyColor = {
            normal: '#0275d8',
            urgent: '#dc3545',
            emergency: '#9c1106'
        };

        return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
            <h2 style="color: ${urgencyColor[urgency]}; margin-top: 0;">⚠️ ESCALATED ALERT (Level ${escalationLevel}): ${anomalyType}</h2>
            <p><strong>Urgency:</strong> <span style="color: ${urgencyColor[urgency]}; font-weight: bold;">${urgencyDisplay[urgency]}</span></p>
            <p><strong>Severity:</strong> <span style="color: ${severityColor[anomaly.severityLevel] || '#ffc107'}; font-weight: bold;">${anomaly.severityLevel.toUpperCase()}</span></p>
            <p><strong>Location:</strong> ${anomaly.location}</p>
            <p><strong>Camera:</strong> ${anomaly.cameraName}</p>
            <p><strong>Time:</strong> ${this.formatTimestamp(anomaly.timestamp)}</p>
            <p><strong>Escalation Time:</strong> ${this.formatTimestamp(new Date())}</p>
            
            <div style="margin: 20px 0;">
                <img src="${anomaly.frameData}" alt="Anomaly Detection" style="max-width: 100%; border: 1px solid #ddd; border-radius: 4px;">
            </div>
            
            <p style="font-weight: bold; color: ${urgencyColor[urgency]};">
                This alert has been escalated and requires your immediate attention!
            </p>
            
            <div style="margin-top: 20px;">
                <a href="${dashboardUrl}/anomalies/${anomaly._id}" style="background-color: ${urgencyColor[urgency]}; color: white; padding: 10px 15px; text-decoration: none; border-radius: 4px; display: inline-block;">Respond Now</a>
            </div>
            
            <p style="margin-top: 30px; font-size: 12px; color: #777;">
                This is an automated escalation from your Security Surveillance System. Do not reply to this email.
            </p>
        </div>
        `;
    }

    async sendAnomalyAlertToUser(anomaly, user) {
        if (!user || !anomaly) {
            console.error('Invalid user or anomaly provided to notification service');
            return false;
        }
        
        console.log(`Sending anomaly alert to user ${user.username} (${user.email})`);
        
        const successfulNotifications = [];
        const dashboardUrl = process.env.DASHBOARD_URL || 'http://localhost:3000/dashboard';
        
        // Build alert subject
        const anomalyType = anomaly.type.charAt(0).toUpperCase() + anomaly.type.slice(1).replace(/_/g, ' ');
        const subject = `Security Alert: ${anomaly.severityLevel.toUpperCase()} severity ${anomalyType} detected`;
        
        // Check user's notification preferences and minimum severity threshold
        const userMinSeverity = user.preferences?.alertMinSeverity || 'medium';
        const severityValues = { 'low': 1, 'medium': 2, 'high': 3, 'critical': 4 };
        
        // Only send if anomaly severity is >= user's minimum threshold
        if (severityValues[anomaly.severityLevel] >= severityValues[userMinSeverity]) {
            // Send email if enabled
            if (user.notifications.email && user.email) {
                try {
                    // Use rich HTML template
                    const htmlEmail = this.generateAnomalyEmailTemplate(anomaly, dashboardUrl);
                    await this.sendEmail(user.email, subject, null, htmlEmail);
                    successfulNotifications.push('email');
                } catch (error) {
                    console.error(`Email notification error for user ${user.username}:`, error);
                }
            }
            
            // Send SMS if enabled and phone number is available
            if (user.notifications.sms && user.phone && this.twilioClient) {
                try {
                    const smsBody = 
                        `SECURITY ALERT: ${anomalyType} detected at ${anomaly.location}, Camera: ${anomaly.cameraName}, ` +
                        `Severity: ${anomaly.severityLevel.toUpperCase()}. ` +
                        `Time: ${this.formatTimestamp(anomaly.timestamp)}. ` +
                        `View at: ${dashboardUrl}/anomalies/${anomaly._id}`;
                    
                    await this.sendSMS(user.phone, smsBody);
                    successfulNotifications.push('sms');
                } catch (error) {
                    console.error(`SMS notification error for user ${user.username}:`, error);
                }
            }
            
            // Send push notification if enabled
            if (user.notifications.push) {
                try {
                    await this.sendPushNotification(
                        user._id,
                        subject,
                        `${anomalyType} detected at ${anomaly.location}`,
                        {
                            anomalyId: anomaly._id.toString(),
                            severity: anomaly.severityLevel,
                            type: anomaly.type,
                            camera: anomaly.cameraName,
                            location: anomaly.location
                        }
                    );
                    successfulNotifications.push('push');
                } catch (error) {
                    console.error(`Push notification error for user ${user.username}:`, error);
                }
            }
            
            // Store notification in database for each successful method
            for (const notificationType of successfulNotifications) {
                try {
                    const notification = new Notification({
                        recipient: user._id,
                        type: notificationType,
                        subject,
                        message: `${anomalyType} detected at ${anomaly.location}`,
                        anomaly: anomaly._id,
                        status: 'sent',
                        metadata: {
                            timestamp: new Date(),
                            deliveryTime: new Date(),
                            severity: anomaly.severityLevel
                        }
                    });
                    
                    await notification.save();
                    
                    // Update anomaly to track notified users
                    anomaly.notifiedUsers.push({
                        user: user._id,
                        notificationType,
                        sentAt: new Date(),
                        deliveryStatus: 'sent'
                    });
                } catch (dbError) {
                    console.error(`Error saving notification record:`, dbError);
                }
            }
            
            // Save anomaly with updated notifiedUsers
            if (successfulNotifications.length > 0) {
                try {
                    await anomaly.save();
                } catch (saveError) {
                    console.error('Error updating anomaly with notification info:', saveError);
                }
            }
            
            return successfulNotifications.length > 0;
        } else {
            console.log(`Skipping notification for user ${user.username} (threshold: ${userMinSeverity}, anomaly: ${anomaly.severityLevel})`);
            return false;
        }
    }

    // Send escalation alert to user
    async sendEscalationAlert(anomaly, user, escalationLevel, urgency = 'normal') {
        if (!user || !anomaly) {
            console.error('Invalid user or anomaly provided to escalation service');
            return false;
        }
        
        console.log(`Sending escalation (Level ${escalationLevel}, ${urgency}) to user ${user.username} (${user.email})`);
        
        const successfulNotifications = [];
        const dashboardUrl = process.env.DASHBOARD_URL || 'http://localhost:3000/dashboard';
        
        // Build alert subject
        const anomalyType = anomaly.type.charAt(0).toUpperCase() + anomaly.type.slice(1).replace(/_/g, ' ');
        const subject = `ESCALATED ALERT (Level ${escalationLevel}): ${anomalyType} at ${anomaly.location}`;
        
        // Always send email for escalations regardless of preferences
        if (user.email) {
            try {
                // Use rich HTML template
                const htmlEmail = this.generateEscalationEmailTemplate(
                    anomaly, 
                    escalationLevel, 
                    urgency, 
                    dashboardUrl
                );
                
                await this.sendEmail(user.email, subject, null, htmlEmail);
                successfulNotifications.push('email');
            } catch (error) {
                console.error(`Email escalation error for user ${user.username}:`, error);
            }
        }
        
        // Always send SMS for urgent or emergency escalations if phone exists
        if (user.phone && this.twilioClient && (urgency === 'urgent' || urgency === 'emergency')) {
            try {
                const smsBody = 
                    `ESCALATED ALERT (Level ${escalationLevel}): ${anomalyType} at ${anomaly.location}, ` +
                    `Camera: ${anomaly.cameraName}, Urgency: ${urgency.toUpperCase()}, ` +
                    `View at: ${dashboardUrl}/anomalies/${anomaly._id}`;
                
                await this.sendSMS(user.phone, smsBody);
                successfulNotifications.push('sms');
            } catch (error) {
                console.error(`SMS escalation error for user ${user.username}:`, error);
            }
        } else if (user.notifications.sms && user.phone && this.twilioClient) {
            // Send SMS for normal urgency only if SMS notifications are enabled
            try {
                const smsBody = 
                    `Escalated Alert: ${anomalyType} at ${anomaly.location}, ` +
                    `Level ${escalationLevel}. View at: ${dashboardUrl}/anomalies/${anomaly._id}`;
                
                await this.sendSMS(user.phone, smsBody);
                successfulNotifications.push('sms');
            } catch (error) {
                console.error(`SMS escalation error for user ${user.username}:`, error);
            }
        }
        
        // Always send push for escalations
        try {
            await this.sendPushNotification(
                user._id,
                subject,
                `ESCALATED: ${anomalyType} at ${anomaly.location}`,
                {
                    anomalyId: anomaly._id.toString(),
                    severity: anomaly.severityLevel,
                    type: anomaly.type,
                    escalationLevel: escalationLevel,
                    urgency: urgency,
                    camera: anomaly.cameraName,
                    location: anomaly.location
                }
            );
            successfulNotifications.push('push');
        } catch (error) {
            console.error(`Push escalation error for user ${user.username}:`, error);
        }
        
        // Store notification in database for each successful method
        for (const notificationType of successfulNotifications) {
            try {
                const notification = new Notification({
                    recipient: user._id,
                    type: notificationType,
                    subject,
                    message: `ESCALATED: ${anomalyType} at ${anomaly.location}`,
                    anomaly: anomaly._id,
                    status: 'sent',
                    metadata: {
                        timestamp: new Date(),
                        deliveryTime: new Date(),
                        severity: anomaly.severityLevel,
                        escalationLevel: escalationLevel,
                        urgency: urgency
                    }
                });
                
                await notification.save();
                
                // Update anomaly to track notified users
                anomaly.notifiedUsers.push({
                    user: user._id,
                    notificationType,
                    sentAt: new Date(),
                    deliveryStatus: 'sent'
                });
            } catch (dbError) {
                console.error(`Error saving escalation notification record:`, dbError);
            }
        }
        
        // Save anomaly with updated notifiedUsers
        if (successfulNotifications.length > 0) {
            try {
                await anomaly.save();
            } catch (saveError) {
                console.error('Error updating anomaly with escalation info:', saveError);
            }
        }
        
        return successfulNotifications.length > 0;
    }

    async sendAnomalyAlert(anomaly) {
        try {
            const adminUsers = await User.find({ role: 'admin', status: 'active' });
            let notifiedAny = false;
            
            for (const admin of adminUsers) {
                const notified = await this.sendAnomalyAlertToUser(anomaly, admin);
                notifiedAny = notifiedAny || notified;
            }
            
            return notifiedAny;
        } catch (error) {
            console.error('Error sending anomaly alerts to admins:', error);
            return false;
        }
    }

    async sendEmail(to, subject, textBody, htmlBody) {
        try {
            // Skip actual sending in development/test mode
            if (process.env.NODE_ENV === 'test' || process.env.SKIP_ACTUAL_EMAILS === 'true') {
                console.log('DEV/TEST MODE: Would send email to', to);
                console.log('Subject:', subject);
                console.log('HTML Body:', htmlBody || 'None');
                return { success: true, id: 'test-email-id' };
            }
            
            const mailOptions = {
                from: process.env.EMAIL_FROM || '"Security System" <security@example.com>',
                to,
                subject
            };
            
            if (htmlBody) {
                mailOptions.html = htmlBody;
                // Create plain text version if textBody not provided
                if (!textBody) {
                    mailOptions.text = htmlBody.replace(/<[^>]*>/g, '');
                } else {
                    mailOptions.text = textBody;
                }
            } else if (textBody) {
                mailOptions.text = textBody;
                mailOptions.html = `<p>${textBody.replace(/\n/g, '<br>')}</p>`;
            }
            
            const info = await this.emailTransporter.sendMail(mailOptions);
            
            console.log('Email sent:', info.messageId);
            return { success: true, id: info.messageId };
        } catch (error) {
            console.error('Error sending email:', error);
            throw error;
        }
    }

    async sendSMS(to, message) {
        try {
            // Skip actual sending in development/test mode
            if (process.env.NODE_ENV === 'test' || process.env.SKIP_ACTUAL_SMS === 'true') {
                console.log('DEV/TEST MODE: Would send SMS to', to);
                console.log('Message:', message);
                return { success: true, id: 'test-sms-id' };
            }
            
            if (!this.twilioClient || !this.twilioPhoneNumber) {
                throw new Error('Twilio is not configured');
            }
            
            const smsResponse = await this.twilioClient.messages.create({
                body: message,
                from: this.twilioPhoneNumber,
                to
            });
            
            console.log('SMS sent:', smsResponse.sid);
            return { success: true, id: smsResponse.sid };
        } catch (error) {
            console.error('Error sending SMS:', error);
            throw error;
        }
    }

    // Send system status notification to admin users
    async sendSystemStatusNotification(subject, message, critical = false) {
        try {
            const adminUsers = await User.find({ role: 'admin', status: 'active' });
            
            if (adminUsers.length === 0) {
                console.warn('No admin users found to notify about system status');
                return false;
            }
            
            const emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                <h2 style="color: ${critical ? '#d9534f' : '#0275d8'}; margin-top: 0;">${critical ? '⚠️ ' : ''}System Status Update</h2>
                <p>${message}</p>
                <p style="margin-top: 30px; font-size: 12px; color: #777;">
                    This is an automated message from your Security Surveillance System.
                </p>
            </div>
            `;
            
            const notificationPromises = adminUsers.map(async (admin) => {
                if (admin.email) {
                    return this.sendEmail(admin.email, subject, null, emailHtml);
                }
                return false;
            });
            
            const results = await Promise.all(notificationPromises);
            return results.some(result => result && result.success);
        } catch (error) {
            console.error('Error sending system status notification:', error);
            return false;
        }
    }

    // Push notification - we'll use a simple placeholder for now
    async sendPushNotification(userId, title, body, data = {}) {
        // This would be implemented with Firebase or another push notification service
        console.log(`Would send push notification to user ${userId}:`);
        console.log(`Title: ${title}`);
        console.log(`Body: ${body}`);
        console.log(`Data:`, data);
        
        return { success: true, id: 'mock-push-id' };
    }

    formatTimestamp(timestamp) {
        if (!timestamp) return 'Unknown time';
        
        const date = new Date(timestamp);
        return date.toLocaleString();
    }
}

module.exports = new NotificationService(); 