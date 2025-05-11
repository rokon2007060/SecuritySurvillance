
# Anomaly Detection System

A security system that analyzes live CCTV footage using image processing and machine learning to detect anomalies in university premises.

## Features

- Live CCTV Video Processing
- Real-time Anomaly Detection
- Machine Learning Integration
- Multi-platform Notification System
- Comprehensive Dashboard & Reporting

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or Atlas)
- Python 3.8+ (for ML models)
- OpenCV
- TensorFlow
- FFmpeg

## Installation

1. Clone the repository
2. Install dependencies:
```bash
npm run install-all
```

3. Create a `.env` file in the backend folder with the following variables:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/anomaly-detection
JWT_SECRET=your_jwt_secret
EMAIL_SERVICE=your_email_service
EMAIL_USER=your_email
EMAIL_PASS=your_email_password
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
```

4. Install Python dependencies:
```bash
pip install opencv-python tensorflow numpy
```

## Project Structure

```
anomaly-detection/
├── backend/
│   ├── models/         # Database models
│   ├── routes/         # API routes
│   ├── controllers/    # Business logic
│   ├── ml/            # Machine learning models
│   └── server.js      # Main server file
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.js
│   └── package.json
└── package.json
```

## Running the Application

1. Start the backend server:
```bash
npm run server
```

2. Start the frontend development server:
```bash
npm run client
```

3. For development with both servers running:
```bash
npm run dev
```

## API Endpoints

- `/api/cameras` - Camera management
- `/api/anomalies` - Anomaly detection and reporting
- `/api/notifications` - Notification system
- `/api/auth` - Authentication

## Machine Learning Integration

The system uses:
- OpenCV for video processing
- TensorFlow for anomaly detection
- Custom CNN models for behavior analysis

## Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a new Pull Request 


## Run the following commands to work in virtual environment
     python -m venv venv
     source venv/bin/activate  # or venv\Scripts\activate on Windows
     pip install -r requirements.txt


## # Adding new dependencies always use the freezing of requirement.txt

        # Install new package
        pip install package-name

        # Update requirements.txt
        pip freeze > requirements.txt
>>>>>>> master
