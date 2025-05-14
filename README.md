# Anomaly Detection System

A modern, automated security surveillance system for real-time violence and anomaly detection in CCTV streams.

## Features

- **Real-time Video Processing**: Process live CCTV footage using WebSockets
- **Advanced Anomaly Detection**: MoViNet-powered ML model for violence detection
- **Auto-Zoom**: Automatically zoom into regions where anomalies are detected
- **Multi-channel Notifications**: Email, SMS, and in-app alerts
- **Comprehensive Dashboard**: Stats, filtering, and historical anomaly review
- **Incident Reporting**: Automatic generation of incident reports
- **Feedback-Based Learning**: Mark false positives to improve detection

## Architecture

The system follows a microservice architecture:

- **Frontend**: React + WebSocket + TailwindCSS
- **Backend**: Node.js + Express + MongoDB + Socket.IO
- **ML Service**: Python + Flask + OpenCV + TensorFlow/MoViNet
- **Notification**: Twilio (SMS), SendGrid (Email)
- **Visualization**: Chart.js/D3.js
- **Deployment**: Docker, PM2

## Prerequisites

- Node.js (v14 or higher)
- Python 3.9+
- Docker and Docker Compose (recommended)
- MongoDB (local or remote)
- SMTP server access (for email notifications)
- Twilio account (for SMS notifications)

## Installation

### Option 1: Using Docker (Recommended)

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd SecuritySurvillance
   ```

2. Create a `.env` file in the root directory:
   ```
   # Backend settings
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://mongodb:27017/anomaly-detection
   ML_SERVICE_URL=http://ml_service:5001
   JWT_SECRET=your_jwt_secret

   # Notification services
   EMAIL_SERVICE=gmail
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASS=your_email_password
   TWILIO_ACCOUNT_SID=your_twilio_sid
   TWILIO_AUTH_TOKEN=your_twilio_token
   TWILIO_PHONE_NUMBER=your_twilio_phone
   ADMIN_EMAIL=admin@example.com
   SECURITY_PHONE=+1234567890
   DASHBOARD_URL=http://localhost:3000/dashboard
   ```

3. Build and start the containers:
   ```bash
   docker-compose up --build
   ```

4. Access the application:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - ML Service: http://localhost:5001

### Option 2: Manual Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone <repository-url>
   cd SecuritySurvillance
   npm install
   ```

2. Set up Python environment for ML service:
   ```bash
   cd ml_service
   python -m venv venv
   source venv/bin/activate  # or venv\Scripts\activate on Windows
   pip install -r requirements.txt
   ```

3. Create `.env` files:
   - In `/backend` directory (same as Docker env)
   - In `/ml_service` directory:
     ```
     FLASK_APP=wsgi.py
     FLASK_ENV=development
     ```

4. Start the MongoDB service (installation required)

5. Start the backend server:
   ```bash
   cd backend
   npm start
   ```

6. Start the ML service:
   ```bash
   cd ml_service
   source venv/bin/activate
   python wsgi.py
   ```

7. Start the frontend:
   ```bash
   cd frontend
   npm start
   ```

## ML Service

The ML microservice uses MoViNet A2 for violence detection, with a fallback to a custom CNN+LSTM model. The service provides:

- Real-time anomaly detection on video frames
- Bounding box detection for regions of interest
- Confidence scoring for detected anomalies
- Severity level classification (low/medium/high)

### ML Model Testing

Test the ML service independently with:

```bash
curl -X GET http://localhost:5001/test-video
```

### ML Model Retraining (Optional)

The ML model can be retrained with collected feedback data:

<<<<<<< HEAD
## Project Structure

```
anomaly-detection/
├── backend/
│   ├── models/         # Database models
│   ├── routes/         # API routes
│   ├── controllers/    # Business logic
│   ├── ml/             # Machine learning models
│   └── server.js       # Main server file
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
=======
1. Collect anomaly data with feedback in MongoDB
2. Run the model training script:
   ```bash
   cd ml_service
   python scripts/train_model.py
   ```
>>>>>>> 58bd868 (ml working on test video but not for the live streaming)

## API Endpoints

### Backend API

- `GET /api/cameras`: List all cameras
- `POST /api/cameras`: Add a new camera
- `GET /api/cameras/:id`: Get camera details
- `PUT /api/cameras/:id`: Update camera
- `DELETE /api/cameras/:id`: Delete camera
- `GET /api/cameras/:id/stream`: WebSocket endpoint for camera stream
- `GET /api/anomalies`: List all anomalies
- `GET /api/anomalies/:id`: Get anomaly details
- `PUT /api/anomalies/:id`: Update anomaly (e.g., mark as reviewed)
- `GET /api/dashboard/stats`: Get dashboard statistics

### ML Service API

- `GET /health`: Health check
- `POST /detect`: Detect anomalies in a frame
- `GET /test-video`: Run detection on a test video

## WebSocket Communication

The frontend communicates with the backend using WebSockets:

1. Frontend connects to `/ws/video-feed`
2. Frontend sends camera frames in base64 format
3. Backend sends frames to ML service for processing
4. When anomalies are detected, backend sends alerts via WebSocket
5. Frontend displays alerts and highlights anomalies

## Troubleshooting

### Common Issues

1. **TensorFlow Hardware Warnings**: Set environment variable `TF_CPP_MIN_LOG_LEVEL=2`
2. **CUDA Errors**: The system is optimized for CPU usage; GPU is optional
3. **WebSocket Connection Issues**: Check your CORS settings and network configuration
4. **MongoDB Connection Issues**: Verify MongoDB is running and connection string is correct

### Logs

- Backend logs: Check console or logs in `backend/logs/`
- ML service logs: Check console or logs in `ml_service/logs/`

## Virtual Environment Setup (Python)

To use a virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
```

## Adding Python Dependencies

Always freeze your installed packages after installing new ones:
```bash
pip install package-name
pip freeze > requirements.txt
```

## Contributing

1. Fork the repository
<<<<<<< HEAD
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Create a new Pull Request
=======
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add some amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.
>>>>>>> 58bd868 (ml working on test video but not for the live streaming)
