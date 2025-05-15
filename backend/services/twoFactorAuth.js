/**
 * Two-Factor Authentication Service
 * 
 * Provides functionality for generating, validating, and managing OTP codes
 * for two-factor authentication.
 */

const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

// OTP configuration
const OTP_LENGTH = 6;
const OTP_EXPIRY = 10 * 60 * 1000; // 10 minutes in milliseconds

// Store OTP codes in memory (replace with Redis in production)
const otpStore = new Map(); // { userId: { code: '123456', expiry: timestamp } }

/**
 * Generate a random OTP code
 * @returns {string} OTP code
 */
const generateOTP = () => {
  // Generate a numeric OTP of specified length
  return crypto.randomInt(Math.pow(10, OTP_LENGTH - 1), Math.pow(10, OTP_LENGTH)).toString();
};

/**
 * Store OTP for a user
 * @param {string} userId User's ID
 * @param {string} code OTP code
 */
const storeOTP = (userId, code) => {
  console.log(`Storing OTP code for user: ${userId}, code: ${code}`);
  const expiry = Date.now() + OTP_EXPIRY;
  otpStore.set(userId.toString(), { code, expiry });
  
  // Debug: Log the current state of the OTP store
  console.log(`Current OTP store has ${otpStore.size} entries`);
  for (const [key, value] of otpStore.entries()) {
    console.log(`OTP for user ${key}: ${value.code}, expires in ${Math.round((value.expiry - Date.now())/1000)}s`);
  }
};

/**
 * Verify an OTP code for a user
 * @param {string} userId User's ID
 * @param {string} code OTP code to verify
 * @returns {boolean} Whether the OTP is valid
 */
const verifyOTP = (userId, code) => {
  console.log(`Verifying OTP for user: ${userId}, submitted code: ${code}`);
  
  // Convert userId to string for consistent comparison
  const userIdStr = userId.toString();
  
  // Debug: Log the current state of the OTP store
  console.log(`Current OTP store has ${otpStore.size} entries`);
  for (const [key, value] of otpStore.entries()) {
    console.log(`OTP for user ${key}: ${value.code}, expires in ${Math.round((value.expiry - Date.now())/1000)}s`);
  }
  
  const otpData = otpStore.get(userIdStr);

  // Check if OTP exists
  if (!otpData) {
    console.log(`No OTP found for user: ${userIdStr}`);
    return false;
  }
  
  // Check if OTP has expired
  if (Date.now() > otpData.expiry) {
    console.log(`OTP for user ${userIdStr} has expired`);
    otpStore.delete(userIdStr);
    return false;
  }

  // Verify OTP code
  const isValid = otpData.code === code;
  console.log(`OTP verification result: ${isValid ? 'valid' : 'invalid'}`);

  // If valid, delete the OTP (one-time use)
  if (isValid) {
    otpStore.delete(userIdStr);
  }

  return isValid;
};

/**
 * Send OTP via email to the user
 * @param {string} userId User ID
 * @returns {Promise<boolean>} Success status
 */
const sendOTPByEmail = async (userId) => {
  try {
    // Find user
    const user = await User.findById(userId);
    if (!user || !user.email) {
      console.log(`User not found or no email for ID: ${userId}`);
      return false;
    }

    // Generate OTP
    const otpCode = generateOTP();
    storeOTP(userId, otpCode);

    console.log(`Sending OTP to user: ${user.email}`);

    // Configure email transport
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT) || 587,
      secure: process.env.EMAIL_SECURE === 'true' || false,
      auth: {
        user: process.env.EMAIL_USER || 'your_email@gmail.com',
        pass: process.env.EMAIL_PASSWORD || 'your_app_password' // Use an app password for Gmail with 2FA
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    // Email content
    const mailOptions = {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: user.email,
      subject: 'Your Security Surveillance System Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Security Verification</h2>
          <p>Hello ${user.firstName || user.username || 'User'},</p>
          <p>Your verification code for Security Surveillance System is:</p>
          <div style="background-color: #f5f5f5; padding: 15px; text-align: center; font-size: 24px; letter-spacing: 5px; font-weight: bold; margin: 20px 0;">
            ${otpCode}
          </div>
          <p>This code will expire in 10 minutes.</p>
          <p>If you didn't request this code, please ignore this email or contact support if you have concerns.</p>
          <p style="color: #777; font-size: 12px; margin-top: 30px;">
            This is an automated message, please do not reply.
          </p>
        </div>
      `
    };

    // Send email
    await transporter.sendMail(mailOptions);
    console.log(`Successfully sent OTP to ${user.email}`);
    return true;
  } catch (error) {
    console.error('Error sending 2FA code:', error);
    return false;
  }
};

/**
 * Generate and send OTP to a user
 * @param {string} userId User's ID
 * @returns {Promise<boolean>} Success status
 */
const generateAndSendOTP = async (userId) => {
  try {
    console.log(`Generating and sending OTP for user ID: ${userId}`);
    const success = await sendOTPByEmail(userId);
    return success;
  } catch (error) {
    console.error('Error in generateAndSendOTP:', error);
    return false;
  }
};

/**
 * Validate whether a user requires 2FA
 * @param {object} user User object
 * @returns {boolean} Whether 2FA is required
 */
const requires2FA = (user) => {
  // Always require 2FA for admins
  if (user.role === 'admin') {
    return true;
  }
  
  // Check user's 2FA settings
  return user.preferences?.twoFactorEnabled === true;
};

/**
 * Enable 2FA for a user
 * @param {string} userId User's ID
 * @returns {Promise<boolean>} Success status
 */
const enable2FA = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      return false;
    }
    
    // Ensure preferences object exists
    if (!user.preferences) {
      user.preferences = {};
    }
    
    // Enable 2FA
    user.preferences.twoFactorEnabled = true;
    await user.save();
    return true;
  } catch (error) {
    console.error('Error enabling 2FA:', error);
    return false;
  }
};

/**
 * Disable 2FA for a user (except for admins)
 * @param {string} userId User's ID
 * @returns {Promise<boolean>} Success status
 */
const disable2FA = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      return false;
    }
    
    // Don't allow disabling 2FA for admins
    if (user.role === 'admin') {
      return false;
    }
    
    // Ensure preferences object exists
    if (!user.preferences) {
      user.preferences = {};
    }
    
    // Disable 2FA
    user.preferences.twoFactorEnabled = false;
    await user.save();
    return true;
  } catch (error) {
    console.error('Error disabling 2FA:', error);
    return false;
  }
};

module.exports = {
  generateOTP,
  verifyOTP,
  generateAndSendOTP,
  requires2FA,
  enable2FA,
  disable2FA
};