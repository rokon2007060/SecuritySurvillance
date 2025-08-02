# MoviNet A2 Violence Detection Implementation

## Overview

This document describes the complete rewrite of the ML service for violence detection using Google's MoviNet A2 model. The implementation focuses specifically on violence detection with automatic alerting to users and administrators.

## What Was Changed

### 1. ML Service Rewrite
- **Replaced**: Complex multi-anomaly detection system
- **With**: Focused MoviNet A2 violence detection
- **Benefits**: 
  - Simpler, more maintainable code
  - Better performance for violence detection
  - Cleaner API interface

### 2. Files Removed
- `ml_service/app/services/violence_detector.py` (old complex implementation)
- `ml_service/app/services/multimodal_detector.py` (audio-visual detector)
- `ml_service/analyze_videos.py` (old video analysis script)
- `ml_service/app/test.py` (outdated test file)

### 3. Files Added/Modified
- `ml_service/app/services/movinet_violence_detector.py` (new MoviNet A2 implementation)
- `ml_service/app/routes.py` (updated for new detector)
- `ml_service/requirements.txt` (streamlined dependencies)
- `ml_service/README.md` (updated documentation)
- `ml_service/start_ml_service.sh` (updated startup script)
- `ml_service/test_violence_detection.py` (comprehensive test suite)
- `backend/routes/alerts.js` (new alert handling endpoint)

## Architecture

### ML Service Components

1. **MoviNet A2 Detector** (`movinet_violence_detector.py`)
   - Loads MoviNet A2 model from TensorFlow Hub
   - Processes 16-frame sequences for temporal analysis
   - Detects violence with confidence scores
   - Sends alerts automatically to backend

2. **API Routes** (`routes.py`)
   - `/health` - Service health check
   - `/detect` - Single frame detection
   - `/detect-batch` - Batch frame detection (recommended)
   - `/test-video` - Test endpoint for validation
   - `/threshold` - Manage detection threshold
   - `/supported-anomalies` - Get supported detection types

3. **Backend Integration** (`backend/routes/alerts.js`)
   - Receives violence alerts from ML service
   - Creates anomaly records in database
   - Finds relevant users to notify
   - Sends email, SMS, and push notifications
   - Escalates high-severity alerts to admins

## Key Features

### Violence Detection
- **Types Detected**: Fighting, Punching, Kicking, Hitting, Aggressive behavior
- **Severity Levels**: Low, Medium, High, Critical
- **Confidence Scoring**: 0.0 to 1.0 scale
- **Bounding Boxes**: Approximate location of violence in frame

### Automatic Alerting
- **Real-time Alerts**: Immediate notification when violence detected
- **User Targeting**: Alerts sent based on camera assignments and severity
- **Multiple Channels**: Email, SMS, push notifications
- **Escalation**: High-severity alerts automatically escalated to admins

### Performance Optimization
- **Frame Buffering**: Processes 16 frames for temporal analysis
- **Detection Intervals**: Configurable minimum time between detections
- **GPU Support**: Optional GPU acceleration for better performance
- **Fallback Model**: Simple CNN model when MoviNet A2 unavailable

## Configuration

### Environment Variables

```bash
# ML Service Configuration
ML_SERVICE_PORT=5001
TF_CPP_MIN_LOG_LEVEL=2

# Security
JWT_SECRET=5763b8521c10068ba74ad1ce6968585df8ec0502b4f0c1da0c2be9e7ef783354
ML_API_KEY=1122

# Backend Integration
BACKEND_URL=http://localhost:5000

# Video Processing
MAX_FRAME_RATE=15
DETECTION_INTERVAL=3
CONFIDENCE_THRESHOLD=0.65
```

### Alert Flow

1. **Detection**: ML service detects violence in video frames
2. **Alert Creation**: Service sends alert to backend `/api/alerts/violence`
3. **User Identification**: Backend finds users to notify based on:
   - Camera assignments
   - Severity level
   - User preferences
4. **Notification**: Backend sends alerts via:
   - Email (with image and details)
   - SMS (text message)
   - Push notifications
5. **Escalation**: High/critical severity alerts also sent to admins
6. **Logging**: All alerts logged for audit trail

## API Usage

### Single Frame Detection
```bash
curl -X POST http://localhost:5001/detect \
  -H "Content-Type: application/json" \
  -H "x-auth-token: 1122" \
  -d '{
    "frame": "data:image/jpeg;base64,<base64_data>",
    "camera_id": "camera_1"
  }'
```

### Batch Detection (Recommended)
```bash
curl -X POST http://localhost:5001/detect-batch \
  -H "Content-Type: application/json" \
  -H "x-auth-token: 1122" \
  -d '{
    "frames": ["data:image/jpeg;base64,<frame1>", "..."],
    "camera_id": "camera_1"
  }'
```

### Response Format
```json
{
  "is_anomaly": true,
  "confidence": 0.85,
  "type": "violence",
  "bounding_box": [50, 50, 400, 350],
  "severity_level": "high",
  "event_type": "violence"
}
```

## Testing

### Automated Test Suite
Run the comprehensive test suite:
```bash
cd ml_service
python test_violence_detection.py
```

### Manual Testing
1. Start services:
   ```bash
   # Backend
   cd backend && npm start
   
   # ML Service
   cd ml_service && ./start_ml_service.sh
   ```

2. Test health check:
   ```bash
   curl http://localhost:5001/health
   ```

3. Test video endpoint:
   ```bash
   curl http://localhost:5001/test-video?deterministic=true
   ```

## Deployment

### Development
```bash
# Start ML service
cd ml_service
./start_ml_service.sh

# Start backend
cd backend
npm start
```

### Production
```bash
# ML Service with Docker
cd ml_service
docker build -t movinet-violence-detector .
docker run -p 5001:5001 --env-file .env movinet-violence-detector

# Backend with PM2
cd backend
pm2 start ecosystem.config.js
```

## Monitoring

### Logs
- ML Service: `ml_service/ml_service.log`
- Backend: `backend/logs/`

### Health Checks
- ML Service: `GET /health`
- Backend: `GET /api/health`

### Metrics
- Detection accuracy
- Response times
- Alert delivery rates
- False positive rates

## Security

### Authentication
- API key authentication for ML service
- JWT tokens for backend integration
- Secure environment variable management

### Data Protection
- Encrypted communication between services
- Secure image data transmission
- User data privacy in notifications

## Troubleshooting

### Common Issues

1. **Model Loading Failed**
   - Check internet connection
   - Verify TensorFlow version compatibility
   - Check available disk space

2. **Alert Delivery Failed**
   - Verify backend URL configuration
   - Check email/SMS service credentials
   - Ensure proper user assignments

3. **Performance Issues**
   - Reduce frame rate
   - Increase detection interval
   - Consider GPU acceleration

### Debug Steps

1. Check service logs
2. Verify environment variables
3. Test individual components
4. Run automated test suite
5. Check network connectivity

## Future Enhancements

### Planned Features
- Real-time video streaming integration
- Custom model training capabilities
- Advanced analytics dashboard
- Multi-camera correlation
- Mobile app integration

### Performance Improvements
- Model optimization for edge devices
- Batch processing optimization
- Caching strategies
- Load balancing support

## Support

For issues and questions:
1. Check the logs for error messages
2. Verify configuration settings
3. Run the test suite
4. Review this documentation
5. Check environment setup

## Migration Guide

### From Old System
1. Stop old ML service
2. Update environment variables
3. Install new dependencies
4. Start new services
5. Run test suite
6. Update client integrations

### Configuration Changes
- Update API endpoints
- Modify alert handling
- Adjust threshold settings
- Review user assignments

This implementation provides a robust, scalable violence detection system with comprehensive alerting capabilities for security surveillance applications. 