const nodemailer = require('nodemailer');
const twilio = require('twilio');

class NotificationService {
    constructor() {
        // Initialize notification channels
        this.initEmailService();
        this.initSMSService();
    }

    initEmailService() {
        try {
            // Email setup
            this.transporter = nodemailer.createTransport({
                service: process.env.EMAIL_SERVICE,
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            });
            console.log('Email notification service initialized');
        } catch (error) {
            console.error('Failed to initialize email service:', error);
            this.transporter = null;
        }
    }

    initSMSService() {
        try {
            // SMS setup (Twilio)
            if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
                this.twilioClient = new twilio(
                    process.env.TWILIO_ACCOUNT_SID,
                    process.env.TWILIO_AUTH_TOKEN
                );
                console.log('SMS notification service initialized (Twilio)');
            } else {
                console.warn('Twilio credentials not provided. SMS notifications disabled.');
                this.twilioClient = null;
            }
        } catch (error) {
            console.error('Failed to initialize SMS service:', error);
            this.twilioClient = null;
        }
    }

    async sendEmailNotification(to, subject, text, html) {
        if (!this.transporter) {
            console.warn('Email service not initialized. Cannot send email.');
            return;
        }

        try {
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: to,
                subject: subject,
                text: text,
                html: html
            };

            await this.transporter.sendMail(mailOptions);
            console.log('Email notification sent successfully to:', to);
        } catch (error) {
            console.error('Error sending email notification:', error);
            throw error;
        }
    }

    async sendSMSNotification(to, message) {
        if (!this.twilioClient) {
            console.warn('SMS service not initialized. Cannot send SMS.');
            return;
        }

        try {
            await this.twilioClient.messages.create({
                body: message,
                to: to,
                from: process.env.TWILIO_PHONE_NUMBER
            });
            console.log('SMS notification sent successfully to:', to);
        } catch (error) {
            console.error('Error sending SMS notification:', error);
            throw error;
        }
    }

    formatTimestamp(timestamp) {
        if (!timestamp) return 'Unknown time';
        
        const date = new Date(timestamp);
        return date.toLocaleString();
    }

    async sendAnomalyAlert(anomaly) {
        try {
            // Define severity color for email
            const severityColors = {
                'low': '#28a745', // Green
                'medium': '#ffc107', // Yellow
                'high': '#dc3545'  // Red
            };
            
            const severityColor = severityColors[anomaly.severityLevel] || severityColors.medium;
            const formattedTime = this.formatTimestamp(anomaly.timestamp || anomaly.createdAt);
            
            // Create subject line with severity
            const subject = `[${anomaly.severityLevel?.toUpperCase() || 'MEDIUM'}] Anomaly Detected: ${anomaly.type}`;
            
            // Create plain text email
            const text = 
                `ANOMALY DETECTED\n` +
                `-------------------\n` +
                `Type: ${anomaly.type}\n` +
                `Event: ${anomaly.eventType || 'violence'}\n` +
                `Location: ${anomaly.location}\n` +
                `Camera: ${anomaly.cameraName || 'Unknown'}\n` +
                `Severity: ${anomaly.severityLevel || 'medium'}\n` +
                `Confidence: ${(anomaly.confidence * 100).toFixed(2)}%\n` +
                `Time: ${formattedTime}\n` +
                `-------------------\n` +
                `Please review this incident in the security dashboard.`;
            
            // Create HTML email with better formatting
            const html = `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #ddd; padding: 20px; border-radius: 5px;">
                    <h2 style="color: ${severityColor}; text-align: center; border-bottom: 2px solid ${severityColor}; padding-bottom: 10px;">
                        Security Alert: ${anomaly.type}
                    </h2>
                    
                    <div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px; margin: 15px 0;">
                        <p><strong>Event Type:</strong> ${anomaly.eventType || 'Violence'}</p>
                        <p><strong>Location:</strong> ${anomaly.location}</p>
                        <p><strong>Camera:</strong> ${anomaly.cameraName || 'Unknown'}</p>
                        <p><strong>Severity:</strong> <span style="color: ${severityColor}; font-weight: bold;">${anomaly.severityLevel?.toUpperCase() || 'MEDIUM'}</span></p>
                        <p><strong>Confidence:</strong> ${(anomaly.confidence * 100).toFixed(2)}%</p>
                        <p><strong>Timestamp:</strong> ${formattedTime}</p>
                    </div>
                    
                    ${anomaly.frameData ? `
                    <div style="text-align: center; margin: 20px 0;">
                        <p><strong>Snapshot:</strong></p>
                        <img src="${anomaly.frameData}" style="max-width: 100%; height: auto; border: 1px solid #ddd; border-radius: 3px;" />
                    </div>` : ''}
                    
                    <div style="text-align: center; margin-top: 20px;">
                        <a href="${process.env.DASHBOARD_URL || '#'}" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
                            View in Dashboard
                        </a>
                    </div>
                </div>
            `;

            // Send email notification
            if (process.env.ADMIN_EMAIL) {
                await this.sendEmailNotification(
                    process.env.ADMIN_EMAIL,
                    subject,
                    text,
                    html
                );
            }

            // Send SMS for high severity anomalies
            if (process.env.SECURITY_PHONE && (anomaly.severityLevel === 'high')) {
                const smsMessage = 
                    `🚨 SECURITY ALERT! ${anomaly.type} detected at ${anomaly.location}. ` +
                    `Severity: ${anomaly.severityLevel?.toUpperCase() || 'HIGH'}. ` +
                    `Time: ${formattedTime}. ` +
                    `Check dashboard immediately.`;
                    
                await this.sendSMSNotification(
                    process.env.SECURITY_PHONE,
                    smsMessage
                );
            }
            
            return true;
        } catch (error) {
            console.error('Failed to send anomaly notification:', error);
            return false;
        }
    }
}

module.exports = new NotificationService(); 