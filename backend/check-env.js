/**
 * Simple script to check environment variables available in the backend
 * Run with: node check-env.js
 */

console.log('Checking environment variables:');
console.log('======================================');

// Check JWT Secret
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'Defined' : 'MISSING');

// Check Email Config
console.log('\nEmail Configuration:');
console.log('EMAIL_SERVICE:', process.env.EMAIL_SERVICE || 'Not defined (default: gmail)');
console.log('EMAIL_HOST:', process.env.EMAIL_HOST || 'Not defined (default: smtp.gmail.com)');
console.log('EMAIL_PORT:', process.env.EMAIL_PORT || 'Not defined (default: 587)');
console.log('EMAIL_SECURE:', process.env.EMAIL_SECURE || 'Not defined (default: false)');
console.log('EMAIL_USER:', process.env.EMAIL_USER || 'Not defined (required)');
console.log('EMAIL_PASSWORD:', process.env.EMAIL_PASSWORD ? 'Defined' : 'MISSING (required)');
console.log('EMAIL_FROM:', process.env.EMAIL_FROM || 'Not defined (defaults to EMAIL_USER)');

// Check MongoDB Connection
console.log('\nMongoDB Configuration:');
console.log('MONGO_URI:', process.env.MONGO_URI ? 'Defined' : 'MISSING');

console.log('======================================');

// Display a help message
console.log('\nIf any required variables are missing, you need to set them in your .env file.');
console.log('For development, you can create a .env file in the backend directory with the following content:');
console.log(`
JWT_SECRET=your_secret_key_here
MONGO_URI=mongodb://localhost:27017/security-surveillance
EMAIL_SERVICE=gmail
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
EMAIL_FROM="Security System <your_email@gmail.com>"
`); 