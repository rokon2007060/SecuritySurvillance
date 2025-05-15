/**
 * Email Verification Service
 * 
 * Handles sending verification emails and validating verification tokens
 */

const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

// Token configuration
const TOKEN_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

// Store verification tokens in memory (replace with Redis or DB in production)
const tokenStore = new Map(); // { email: { token: 'token', expiry: timestamp, userId: 'id' } }

/**
 * Generate a random verification token
 * @returns {string} Verification token
 */
const generateToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Store verification token for a user
 * @param {string} email User's email
 * @param {string} userId User's ID
 * @param {string} token Verification token
 */
const storeToken = (email, userId, token) => {
  const expiry = Date.now() + TOKEN_EXPIRY;
  tokenStore.set(email, { token, expiry, userId });
};

/**
 * Verify a token for a user's email
 * @param {string} email User's email
 * @param {string} token Token to verify
 * @returns {string|null} User ID if token is valid, null otherwise
 */
const verifyToken = (email, token) => {
  const tokenData = tokenStore.get(email);

  // Check if token exists and hasn't expired
  if (!tokenData || Date.now() > tokenData.expiry) {
    return null;
  }

  // Verify token
  const isValid = tokenData.token === token;

  // If valid, delete the token (one-time use) and return user ID
  if (isValid) {
    const userId = tokenData.userId;
    tokenStore.delete(email);
    return userId;
  }

  return null;
};

/**
 * Send verification email to user
 * @param {string} email User's email
 * @param {string} userId User's ID
 * @param {string} username User's username
 * @returns {Promise<string>} The verification token
 */
const sendVerificationEmail = async (email, userId, username) => {
  try {
    // Generate token
    const token = generateToken();
    storeToken(email, userId, token);

    // Configure email transport
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER || 'your_email@gmail.com',
        pass: process.env.EMAIL_PASSWORD || 'your_app_password' // Use an app password for Gmail with 2FA
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    // Frontend URL for verification
    const verifyUrl = `http://localhost:3000/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

    // Email content
    const mailOptions = {
      from: process.env.EMAIL_FROM || '"Security System" <security@example.com>',
      to: email,
      subject: 'Verify Your Email for Security Surveillance System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Email Verification</h2>
          <p>Hello ${username},</p>
          <p>Thank you for registering with the Security Surveillance System. Please verify your email address by clicking the button below:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verifyUrl}" style="background-color: #1976d2; color: white; padding: 12px 20px; text-decoration: none; border-radius: 4px; font-weight: bold;">
              Verify Your Email
            </a>
          </div>
          <p>Alternatively, you can copy and paste the following link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${verifyUrl}</p>
          <p>This link will expire in 24 hours.</p>
          <p>If you didn't request this verification, please ignore this email.</p>
          <p style="color: #777; font-size: 12px; margin-top: 30px;">
            This is an automated message, please do not reply.
          </p>
        </div>
      `
    };

    // Send email
    await transporter.sendMail(mailOptions);
    
    return token;
  } catch (error) {
    console.error('Error sending verification email:', error);
    throw error;
  }
};

/**
 * Verify user's email by token
 * @param {string} email User's email
 * @param {string} token Verification token
 * @returns {Promise<boolean>} Whether verification was successful
 */
const verifyEmail = async (email, token) => {
  try {
    const userId = verifyToken(email, token);
    
    if (!userId) {
      return false;
    }

    // Update user's email verification status
    const user = await User.findById(userId);
    if (!user) {
      return false;
    }
    
    user.emailVerified = true;
    await user.save();
    
    return true;
  } catch (error) {
    console.error('Error verifying email:', error);
    return false;
  }
};

/**
 * Resend verification email
 * @param {string} email User's email
 * @returns {Promise<boolean>} Whether email was sent successfully
 */
const resendVerification = async (email) => {
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return false;
    }

    await sendVerificationEmail(email, user._id, user.username || user.firstName || 'User');
    return true;
  } catch (error) {
    console.error('Error resending verification email:', error);
    return false;
  }
};

module.exports = {
  sendVerificationEmail,
  verifyEmail,
  resendVerification
}; 