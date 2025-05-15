# Security Surveillance System - Email Setup

## Overview

This guide will help you set up email for two-factor authentication (2FA) and notifications in the Security Surveillance System. The system requires a working email configuration to send:

1. Two-factor authentication codes during login
2. Email verification messages during registration
3. Security alerts and notifications

## Email Setup Instructions

### Option 1: Using Environment Variables (Recommended)

Set the following environment variables in your system:

```bash
export EMAIL_SERVICE=gmail
export EMAIL_HOST=smtp.gmail.com
export EMAIL_PORT=587
export EMAIL_SECURE=false
export EMAIL_USER=your_email@gmail.com
export EMAIL_PASSWORD=your_app_password
export EMAIL_FROM="Security System <your_email@gmail.com>"
```

### Option 2: Creating a .env File

Create a `.env` file in the `backend` directory with the following content:

```
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
EMAIL_FROM="Security System <your_email@gmail.com>"
```

## Gmail-Specific Setup

If you're using Gmail with 2FA enabled on your Google account (recommended), you'll need to create an App Password:

1. Go to your Google Account settings (https://myaccount.google.com/)
2. Select "Security" from the left menu
3. Under "Signing in to Google", select "2-Step Verification"
4. Scroll down and select "App passwords"
5. Generate a new app password for "Mail" and "Other" (name it "Security Surveillance")
6. Use this generated password as your `EMAIL_PASSWORD` in the configuration

## Testing the Email Configuration

To test if your email configuration is working correctly:

1. Start the backend server
2. Try to register a new admin account
3. Check if you receive a verification email
4. Try to log in - for admin accounts, you should receive a 2FA code

## Troubleshooting

### Common Gmail Issues

- **534-5.7.9 Application-specific password required**: This means you need to create an App Password as described above
- **535-5.7.8 Username and Password not accepted**: Double-check your email and password
- **550 5.7.1 Email sending limit exceeded**: You've hit Gmail's sending limits, wait 24 hours

### General Troubleshooting

1. Make sure your email service allows less secure apps
2. Check if your email provider blocks outgoing SMTP
3. Verify that your backend server is correctly loading the environment variables

## Support

If you continue to experience issues with email delivery, please check the server logs for more detailed error messages or contact system support. 