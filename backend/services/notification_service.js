const nodemailer = require('nodemailer');
const twilio = require('twilio');

class NotificationService {
    constructor() {
        // Email setup
        this.transporter = nodemailer.createTransport({
            service: process.env.EMAIL_SERVICE,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        // SMS setup
        this.twilioClient = new twilio(
            process.env.TWILIO_ACCOUNT_SID,
            process.env.TWILIO_AUTH_TOKEN
        );
    }

    async sendEmailNotification(to, subject, text, html) {
        try {
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: to,
                subject: subject,
                text: text,
                html: html
            };

            await this.transporter.sendMail(mailOptions);
            console.log('Email notification sent successfully');
        } catch (error) {
            console.error('Error sending email notification:', error);
            throw error;
        }
    }

    async sendSMSNotification(to, message) {
        try {
            await this.twilioClient.messages.create({
                body: message,
                to: to,
                from: process.env.TWILIO_PHONE_NUMBER
            });
            console.log('SMS notification sent successfully');
        } catch (error) {
            console.error('Error sending SMS notification:', error);
            throw error;
        }
    }

    async sendAnomalyAlert(anomaly) {
        const subject = `Anomaly Detected: ${anomaly.type}`;
        const text = `Anomaly detected at ${anomaly.location}\nType: ${anomaly.type}\nSeverity: ${anomaly.severity}\nConfidence: ${anomaly.confidence}`;
        const html = `
            <h2>Anomaly Alert</h2>
            <p><strong>Location:</strong> ${anomaly.location}</p>
            <p><strong>Type:</strong> ${anomaly.type}</p>
            <p><strong>Severity:</strong> ${anomaly.severity}</p>
            <p><strong>Confidence:</strong> ${anomaly.confidence}</p>
            <p><strong>Timestamp:</strong> ${anomaly.timestamp}</p>
        `;

        // Send email to administrators
        await this.sendEmailNotification(
            process.env.ADMIN_EMAIL,
            subject,
            text,
            html
        );

        // Send SMS to security personnel for critical anomalies
        if (anomaly.severity === 'critical') {
            await this.sendSMSNotification(
                process.env.SECURITY_PHONE,
                `CRITICAL ALERT: ${anomaly.type} detected at ${anomaly.location}`
            );
        }
    }
}

module.exports = new NotificationService(); 