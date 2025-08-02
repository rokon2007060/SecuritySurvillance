# MoviNet A2 Violence Detection Service

This service provides real-time violence detection using Google's MoviNet A2 model for security surveillance systems.

## Features

- **MoviNet A2 Model**: State-of-the-art video action recognition model
- **Real-time Violence Detection**: Detects violence in video streams with high accuracy
- **Automatic Alerting**: Sends alerts to backend service when violence is detected
- **Frame Buffering**: Processes 16-frame sequences for temporal analysis
- **Multiple Severity Levels**: Categorizes violence by severity (low, medium, high, critical)
- **RESTful API**: Easy integration with existing surveillance systems

## Setup

### 1. Environment Variables

Create a `.env` file in the ml_service directory with the following configuration:

```bash
# Service Configuration
ML_SERVICE_PORT=5001
TF_CPP_MIN_LOG_LEVEL=2

# Security
JWT_SECRET=5763b8521c10068ba74ad1ce6968585df8ec0502b4f0c1da0c2be9e7ef783354
ML_API_KEY=1122

# Backend Integration
BACKEND_URL=http://localhost:5000

# Model Configuration
ML_MODEL_PATH=./models

# Video Processing
MAX_FRAME_RATE=15
DETECTION_INTERVAL=3
CONFIDENCE_THRESHOLD=0.65

# Logging
LOG_LEVEL=info

# Hardware Acceleration (optional)
# CUDA_VISIBLE_DEVICES=0
```

### 2. Installation

```bash
# Install dependencies
pip install -r requirements.txt

# Start the service
python app.py
```

### 3. Docker Setup

```bash
# Build the image
docker build -t movinet-violence-detector .

# Run the container
docker run -p 5001:5001 --env-file .env movinet-violence-detector
```

## API Endpoints

### Health Check
```http
GET /health
```

### Single Frame Detection
```http
POST /detect
Content-Type: application/json
x-auth-token: <your-api-key>

{
  "frame": "data:image/jpeg;base64,<base64-encoded-frame>",
  "camera_id": "camera-1"
}
```

### Batch Frame Detection
```http
POST /detect-batch  
Content-Type: application/json
x-auth-token: <your-api-key>

{
  "frames": ["data:image/jpeg;base64,<frame1>", "data:image/jpeg;base64,<frame2>", ...],
  "camera_id": "camera-1"
}
```

### Test Video
```http
GET /test-video?deterministic=true
```

### Manage Threshold
```http
GET /threshold
POST /threshold
Content-Type: application/json
x-auth-token: <your-api-key>

{
  "threshold": 0.7
}
```

## Response Format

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

## Model Details

### MoviNet A2
- **Input**: 16 frames of 224x224 RGB images
- **Output**: Action classification with confidence scores
- **Processing**: Temporal analysis for violence detection
- **Accuracy**: High accuracy for violence detection scenarios

### Fallback Model
If MoviNet A2 is unavailable, a simple CNN fallback model is used for testing.

## Violence Detection

The service detects various types of violence:
- Fighting
- Punching
- Kicking
- Hitting
- Aggressive behavior
- Physical altercations

### Severity Levels
- **Low**: Minor aggressive behavior
- **Medium**: Moderate violence
- **High**: Serious violence
- **Critical**: Extreme violence requiring immediate attention

## Integration with Backend

When violence is detected, the service automatically sends alerts to the backend service at `/api/alerts/violence`. The backend then:

1. Creates an anomaly record
2. Finds relevant users to notify
3. Sends email, SMS, and push notifications
4. Logs the incident
5. Escalates high-severity alerts to administrators

## Configuration

### Detection Settings
- `CONFIDENCE_THRESHOLD`: Minimum confidence for violence detection (default: 0.65)
- `DETECTION_INTERVAL`: Minimum seconds between detections (default: 3)
- `MAX_FRAME_RATE`: Maximum frames per second to process (default: 15)

### Performance Optimization
- Frame buffering for batch processing
- Configurable detection intervals
- GPU acceleration support (optional)

## Troubleshooting

### Common Issues

1. **Model Loading Error**
   - Check internet connection for downloading MoviNet A2
   - Verify TensorFlow and TensorFlow Hub versions

2. **Alert Sending Failed**
   - Verify `BACKEND_URL` is correct
   - Check backend service is running
   - Ensure proper API key configuration

3. **Low Performance**
   - Reduce `MAX_FRAME_RATE` for slower hardware
   - Increase `DETECTION_INTERVAL` to reduce processing frequency
   - Consider GPU acceleration for better performance

### Logs
Check `ml_service.log` for detailed error messages and processing information.

## Security Considerations

- Use strong API keys in production
- Implement rate limiting for API endpoints
- Secure communication between ML service and backend
- Regular security updates for dependencies

## Development

### Testing
```bash
# Run unit tests
python -m pytest tests/

# Test with sample video
curl -X GET http://localhost:5001/test-video?deterministic=true
```

### Model Updates
To use a different model version, update the `model_url` in `movinet_violence_detector.py`.

## Support

For issues and feature requests, please check the logs and ensure proper configuration before reporting problems. 