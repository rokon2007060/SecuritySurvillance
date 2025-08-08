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

    // Generate rich HTML email template for test alert
    generateTestAlertEmailTemplate(anomaly, dashboardUrl) {
        const alertType = anomaly.type.charAt(0).toUpperCase() + anomaly.type.slice(1).replace(/_/g, ' ');
        const severityColor = {
            low: '#28a745',
            medium: '#ffc107',
            high: '#dc3545',
            critical: '#9c1106'
        };

        return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 2px dashed #ffc107; border-radius: 5px; background-color: #fffbf0;">
            <h2 style="color: #ffc107; margin-top: 0;">🧪 TEST ALERT: ${alertType}</h2>
            <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 4px; padding: 10px; margin: 10px 0;">
                <p style="margin: 0; color: #856404; font-weight: bold;">⚠️ This is a TEST alert triggered by an administrator for testing purposes.</p>
            </div>
            <p><strong>Severity:</strong> <span style="color: ${severityColor[anomaly.severityLevel] || '#ffc107'}; font-weight: bold;">${anomaly.severityLevel.toUpperCase()}</span></p>
            <p><strong>Location:</strong> ${anomaly.location}</p>
            <p><strong>Camera:</strong> ${anomaly.cameraName}</p>
            <p><strong>Time:</strong> ${this.formatTimestamp(anomaly.timestamp)}</p>
            <p><strong>Confidence:</strong> ${Math.round(anomaly.confidence * 100)}%</p>
            <p><strong>Test Message:</strong> ${anomaly.testMessage || 'No specific test message'}</p>
            
            <div style="margin: 20px 0;">
                <img src="${anomaly.frameData}" alt="Test Alert Detection" style="max-width: 100%; border: 1px solid #ddd; border-radius: 4px; opacity: 0.7;">
            </div>
            
            <p style="color: #856404; font-style: italic;">This test alert was triggered to verify the notification system is working correctly.</p>
            
            <div style="margin-top: 20px;">
                <a href="${dashboardUrl}/anomalies/${anomaly._id}" style="background-color: #ffc107; color: #000; padding: 10px 15px; text-decoration: none; border-radius: 4px; display: inline-block;">View Test Alert Details</a>
            </div>
            
            <p style="margin-top: 30px; font-size: 12px; color: #777;">
                This is a TEST alert from your Security Surveillance System. No real security threat was detected.
            </p>
        </div>
        `;
    }

    async sendAnomalyAlertToUser(anomaly, user, isTestAlert = false) {
        try {
            console.log(`Sending ${isTestAlert ? 'test ' : ''}anomaly alert to user: ${user.username}`);
        
            // Check user notification preferences
            const userPreferences = user.preferences || {};
            const enableEmail = userPreferences.enableEmail !== false; // Default to true
            const enableSMS = userPreferences.enableSMS === true;
            const enablePush = userPreferences.enablePush !== false; // Default to true
            
            // Prepare alert message
            const alertType = isTestAlert ? 'TEST ALERT' : anomaly.type.toUpperCase();
            const severity = anomaly.severityLevel || 'medium';
            const location = anomaly.location || 'Unknown Location';
            const cameraName = anomaly.cameraName || 'Unknown Camera';
            const confidence = Math.round((anomaly.confidence || 0) * 100);
            const timestamp = this.formatTimestamp(anomaly.timestamp);
            
            // Create alert message
            let subject, message;
            if (isTestAlert) {
                subject = `🧪 TEST ALERT: ${alertType} - ${severity.toUpperCase()}`;
                message = `🧪 TEST ALERT\n\nType: ${alertType}\nSeverity: ${severity.toUpperCase()}\nLocation: ${location}\nCamera: ${cameraName}\nConfidence: ${confidence}%\nTime: ${timestamp}\n\nThis is a TEST alert triggered by an administrator for testing purposes.`;
            } else {
                subject = `🚨 Security Alert: ${alertType} - ${severity.toUpperCase()}`;
                message = `🚨 SECURITY ALERT\n\nType: ${alertType}\nSeverity: ${severity.toUpperCase()}\nLocation: ${location}\nCamera: ${cameraName}\nConfidence: ${confidence}%\nTime: ${timestamp}\n\nPlease review this alert immediately.`;
            }
            
            // Send email notification
            if (enableEmail && user.email) {
                try {
                    const dashboardUrl = process.env.DASHBOARD_URL || 'http://localhost:3000';
                    const htmlBody = isTestAlert ? 
                        this.generateTestAlertEmailTemplate(anomaly, dashboardUrl) :
                        this.generateAnomalyEmailTemplate(anomaly, dashboardUrl);
                    
                    await this.sendEmail(
                        user.email,
                        subject,
                        message,
                        htmlBody
                    );
                    
                    console.log(`Email sent successfully to ${user.email}`);
                } catch (emailError) {
                    console.error(`Failed to send email to ${user.email}:`, emailError);
                }
            }
            
            // Send SMS notification
            if (enableSMS && user.phone) {
                try {
                    await this.sendSMS(user.phone, message);
                    console.log(`SMS sent successfully to ${user.phone}`);
                } catch (smsError) {
                    console.error(`Failed to send SMS to ${user.phone}:`, smsError);
                }
            }
            
            // Send push notification
            if (enablePush) {
                try {
                    await this.sendPushNotification(
                        user._id,
                        subject,
                        message,
                        {
                            type: 'anomaly_alert',
                            anomalyId: anomaly._id,
                            isTestAlert: isTestAlert
                        }
                    );
                    console.log(`Push notification sent successfully to ${user.username}`);
                } catch (pushError) {
                    console.error(`Failed to send push notification to ${user.username}:`, pushError);
                }
            }
            
            // Create notification record in database
                try {
                    const notification = new Notification({
                        recipient: user._id,
                    type: 'email', // Default to email type
                    subject: subject,
                    message: message,
                        anomaly: anomaly._id,
                        status: 'sent',
                        metadata: {
                            timestamp: new Date(),
                            deliveryTime: new Date(),
                        retryCount: 0
                        }
                    });
                    
                    await notification.save();
                console.log(`Notification record created for user ${user.username}`);
                
                } catch (dbError) {
                console.error(`Failed to create notification record for ${user.username}:`, dbError);
                }
            
            return true;
            
        } catch (error) {
            console.error(`Error sending ${isTestAlert ? 'test ' : ''}anomaly alert to user ${user.username}:`, error);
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