/**
 * Email Credentials Configuration Script
 * Run this script to set up email credentials for the application
 */

const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('Security Surveillance System - Email Credentials Configuration');
console.log('============================================================');
console.log('This script will help you set up email credentials for 2FA and notifications.');
console.log('For Gmail accounts with 2FA enabled, you need to use an App Password.');
console.log('Get an App Password at: https://myaccount.google.com/apppasswords');
console.log('============================================================\n');

const questions = [
  {
    name: 'EMAIL_USER',
    prompt: 'Enter your email address:',
    default: ''
  },
  {
    name: 'EMAIL_PASSWORD',
    prompt: 'Enter your email password or app password:',
    default: '',
    sensitive: true
  },
  {
    name: 'EMAIL_FROM',
    prompt: 'Enter the "From" name for emails (e.g., "Security System"):',
    default: 'Security System'
  }
];

const envPath = path.join(__dirname, '.env');
let envContent = '';

// Check if .env file exists and read it
if (fs.existsSync(envPath)) {
  envContent = fs.readFileSync(envPath, 'utf8');
}

const askQuestion = (question) => {
  return new Promise((resolve) => {
    const defaultText = question.default ? ` (default: ${question.default})` : '';
    const prompt = `${question.prompt}${defaultText}: `;
    
    if (question.sensitive) {
      // For sensitive info, don't show default value
      rl.question(prompt, (answer) => {
        resolve(answer || question.default);
      });
    } else {
      rl.question(prompt, (answer) => {
        resolve(answer || question.default);
      });
    }
  });
};

const askQuestions = async () => {
  const answers = {};
  
  for (const question of questions) {
    answers[question.name] = await askQuestion(question);
  }
  
  return answers;
};

const updateEnvFile = (answers) => {
  let newEnvContent = envContent;
  
  // Update each answer in the .env content
  for (const [key, value] of Object.entries(answers)) {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    if (newEnvContent.match(regex)) {
      // Update existing entry
      newEnvContent = newEnvContent.replace(regex, `${key}=${value}`);
    } else {
      // Add new entry
      newEnvContent += `\n${key}=${value}`;
    }
  }
  
  // Add other required entries if not exist
  if (!newEnvContent.includes('EMAIL_SERVICE=')) {
    newEnvContent += '\nEMAIL_SERVICE=gmail';
  }
  if (!newEnvContent.includes('EMAIL_HOST=')) {
    newEnvContent += '\nEMAIL_HOST=smtp.gmail.com';
  }
  if (!newEnvContent.includes('EMAIL_PORT=')) {
    newEnvContent += '\nEMAIL_PORT=587';
  }
  if (!newEnvContent.includes('EMAIL_SECURE=')) {
    newEnvContent += '\nEMAIL_SECURE=false';
  }
  
  return newEnvContent;
};

const run = async () => {
  try {
    const answers = await askQuestions();
    const newEnvContent = updateEnvFile(answers);
    
    fs.writeFileSync(envPath, newEnvContent);
    
    console.log('\nCredentials have been saved successfully!');
    console.log('You can now use the 2FA and notification features.');
    
    // Also print instructions for setting environment variables directly
    console.log('\nAlternatively, you can set these environment variables directly:');
    for (const [key, value] of Object.entries(answers)) {
      const displayValue = value && key.includes('PASSWORD') ? '********' : value;
      console.log(`export ${key}=${displayValue}`);
    }
    
  } catch (error) {
    console.error('Error saving credentials:', error);
  } finally {
    rl.close();
  }
};

run(); 