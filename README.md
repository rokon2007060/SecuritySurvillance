# Anomaly Detection System

A modern, automated security surveillance system for real-time violence and anomaly detection in CCTV streams with comprehensive dashboard and incident tracking.

## Overview

The Anomaly Detection System is a full-stack web application designed to monitor and detect suspicious activities in video feeds using machine learning. It processes live CCTV footage, identifies anomalies in real-time, and provides automated alerts and incident management capabilities.

## Features

- Real-time Video Processing: Process live CCTV footage using WebSockets
- Advanced Anomaly Detection: ML model-powered detection of anomalies in video frames
- Auto-Zoom: Automatically zoom into regions where anomalies are detected
- Multi-channel Notifications: Email and SMS alerts for detected anomalies
- Comprehensive Dashboard: Statistics, filtering, and historical anomaly review
- Incident Reporting: Automatic generation and tracking of incident reports
- Feedback-Based Learning: Mark false positives to improve detection accuracy
- User Authentication: Secure JWT-based authentication system
- Multi-user Support: Role-based access control for different user types

## Technology Stack

### Frontend
- React 18.2.0 with Material-UI component library
- WebSocket for real-time communication
- Chart.js and Recharts for data visualization
- Socket.IO client for bidirectional events
- TensorFlow.js for browser-based ML inference

### Backend
- Node.js with Express.js framework
- MongoDB for data persistence
- Socket.IO for real-time bidirectional communication
- JWT for authentication and authorization
- Twilio integration for SMS notifications
- Nodemailer for email notifications
- Winston for logging
- FFmpeg for video processing

### ML Service
- Python 3.9+ with Flask framework
- TensorFlow 2.19.0 for machine learning
- OpenCV for video processing and frame analysis
- Gunicorn for production WSGI server

### Infrastructure
- Docker and Docker Compose for containerization
- MongoDB for persistent data storage
- PM2 for process management (optional)

## Project Structure

```
SecuritySurvillance/
├── frontend/                 # React frontend application
│   ├── public/              # Static assets
│   ├── src/                 # React components and pages
│   ├── package.json         # Frontend dependencies
│   └── .env                 # Frontend environment variables
├── backend/                 # Node.js Express backend
│   ├── routes/              # API route handlers
│   ├── models/              # MongoDB schemas
│   ├── middleware/          # Express middleware
│   ├── controllers/         # Business logic
│   ├── server.js            # Main server file
│   ├── package.json         # Backend dependencies
│   ├── Dockerfile           # Backend container configuration
│   └── .env                 # Backend environment variables
├── ml_service/              # Python Flask ML service
│   ├── app.py               # Flask application
│   ├── wsgi.py              # WSGI entry point
│   ├── models/              # Pre-trained ML models
│   ├── requirements.txt      # Python dependencies
│   ├── Dockerfile           # ML service container
│   └── .env                 # ML service environment variables
├── docker-compose.yml       # Docker compose configuration
├── start.sh                 # Quick start script
├── start_dev.sh             # Development startup script
├── package.json             # Root package configuration
└── README.md               # This file
```

## Prerequisites

- Node.js v14 or higher
- Python 3.9+
- MongoDB 4.4 or higher (local or remote instance)
- Docker and Docker Compose (for containerized deployment)
- Git

## Installation

### Quick Start with Docker (Recommended)

The fastest way to get the system running is with Docker Compose:

```bash
git clone https://github.com/rokon2007060/SecuritySurvillance.git
cd SecuritySurvillance
docker-compose up --build
```

This will start all services automatically:
- ML Service on http://localhost:5001
- Backend on http://localhost:5000
- Frontend on http://localhost:3000
- MongoDB on localhost:27017

### Manual Setup

#### 1. Clone Repository and Install Dependencies

```bash
git clone https://github.com/rokon2007060/SecuritySurvillance.git
cd SecuritySurvillance
npm run install-all
```

#### 2. Set Up Python Environment

```bash
cd ml_service
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

#### 3. Configure Environment Variables

Create a .env file in the backend directory:

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/anomaly-detection
ML_SERVICE_URL=http://localhost:5001
JWT_SECRET=your_secure_jwt_secret_key
NODE_ENV=development
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_password
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=your_twilio_phone_number
ADMIN_EMAIL=admin@example.com
SECURITY_PHONE=+1234567890
DASHBOARD_URL=http://localhost:3000/dashboard
```

Create a .env file in the ml_service directory:

```
FLASK_APP=wsgi.py
FLASK_ENV=development
PORT=5001
TF_CPP_MIN_LOG_LEVEL=2
```

#### 4. Start MongoDB

```bash
# If running locally
mongod

# Or use Docker
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

#### 5. Start All Services

Open three separate terminal windows:

**Terminal 1 - ML Service**
```bash
cd ml_service
source venv/bin/activate  # On Windows: venv\Scripts\activate
gunicorn --bind 0.0.0.0:5001 wsgi:app
# Or for development: python app.py
```

**Terminal 2 - Backend**
```bash
cd backend
npm start
# Or for development with auto-reload: npm run dev
```

**Terminal 3 - Frontend**
```bash
cd frontend
npm start
```

#### 6. Access the Application

Open your browser and navigate to: http://localhost:3000

## Development

### Using the Development Script

For automatic startup of all services in development mode:

```bash
chmod +x start_dev.sh
./start_dev.sh
```

### Running Individual Services

Development mode with auto-reload:

```bash
# Backend with nodemon
cd backend && npm run dev

# Frontend with React hot reload
cd frontend && npm start

# ML Service with Flask reloader
cd ml_service && python app.py
```

## API Documentation

### Backend API Endpoints

#### Camera Management
- GET /api/cameras - List all cameras
- POST /api/cameras - Add a new camera
- GET /api/cameras/:id - Get camera details
- PUT /api/cameras/:id - Update camera configuration
- DELETE /api/cameras/:id - Delete a camera
- GET /api/cameras/:id/stream - WebSocket endpoint for live stream

#### Anomaly Detection
- GET /api/anomalies - List all detected anomalies
- GET /api/anomalies/:id - Get specific anomaly details
- PUT /api/anomalies/:id - Update anomaly status (mark as reviewed)
- POST /api/anomalies/:id/feedback - Submit feedback for learning

#### Dashboard and Analytics
- GET /api/dashboard/stats - Get dashboard statistics
- GET /api/dashboard/summary - Get system overview

#### Incident Reporting
- GET /api/reporting/summary - Get reporting statistics
- GET /api/reporting/camera/:id - Get anomalies by camera
- GET /api/reporting/trends - Get time-based trend analysis
- GET /api/reporting/export - Export anomaly data (admin)
- GET /api/reporting/export-data - Export with format options (admin)

#### Authentication
- POST /api/auth/register - Register new user
- POST /api/auth/login - User login
- POST /api/auth/logout - User logout
- GET /api/auth/verify - Verify token

### ML Service API Endpoints

- GET /health - Health check and system status
- POST /detect - Detect anomalies in a single frame
- POST /detect-batch - Process multiple frames (higher accuracy)
- GET /test-video - Run detection on test video

## Troubleshooting

### Port Already in Use

If you see "Something is already running on port 3000/5000/5001":

```bash
# Find process using the port (Linux/Mac)
lsof -i :3000
# Kill the process
kill -9 <PID>

# On Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### MongoDB Connection Issues

- Verify MongoDB is running: `mongo --version`
- Check connection string in .env file
- Ensure MongoDB is accessible at the specified URI
- Check firewall settings if using remote MongoDB

### ML Service Startup Issues

- Ensure you run commands from ml_service directory
- Check Python version: `python --version` (should be 3.9+)
- Verify virtual environment is activated
- Check TensorFlow installation: `python -c "import tensorflow; print(tensorflow.__version__)"`

### WebSocket Connection Issues

- Check CORS settings in backend configuration
- Verify Socket.IO is properly initialized
- Check network connectivity and firewall rules
- Verify both frontend and backend are running on correct ports

### TensorFlow Warnings

TensorFlow may show various warnings during initialization. These are typically safe to ignore:

```bash
# To suppress warnings, set environment variable
export TF_CPP_MIN_LOG_LEVEL=2
```

### Frontend Build Issues

```bash
# Clear cache and reinstall
cd frontend
rm -rf node_modules package-lock.json
npm install
npm start
```

### Backend Module Not Found

Always ensure you're running commands from the correct directory:

```bash
# Correct
cd backend && npm start

# Incorrect (will fail)
npm start  # from root directory
```

## Logs

Application logs are stored in respective directories:

- Backend logs: Check console output or `backend/logs/` directory
- ML Service logs: Check console output or `ml_service/logs/` directory
- Frontend logs: Check browser console (F12) and terminal output

## Database

### MongoDB Collections

- cameras: Stores camera configuration and metadata
- anomalies: Stores detected anomalies with timestamps
- users: Stores user accounts and authentication data
- incidents: Stores incident reports generated from anomalies
- notifications: Stores notification history and delivery status

## Configuration

### Environment Variables

Key configuration options can be set via environment variables:

- PORT: Service port (default: 5000 for backend, 5001 for ML service, 3000 for frontend)
- MONGODB_URI: MongoDB connection string
- JWT_SECRET: Secret key for JWT token generation
- ML_SERVICE_URL: URL of the ML service
- TWILIO_ACCOUNT_SID: Twilio account ID for SMS
- TWILIO_AUTH_TOKEN: Twilio authentication token
- EMAIL_USER: Email account for sending notifications
- EMAIL_PASS: Email password or app-specific password

## Performance Optimization

- GPU support is optional; the system runs efficiently on CPU
- Batch processing mode is available for higher accuracy
- WebSocket streaming minimizes latency
- MongoDB indexing is applied to frequently queried fields
- Gunicorn workers can be scaled for production load

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Contributing

Contributions are welcome. Please follow these guidelines:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Support

For issues, questions, or contributions, please open an issue on the GitHub repository.

## Project Status

This is an active project under development. Features and improvements are regularly added.
