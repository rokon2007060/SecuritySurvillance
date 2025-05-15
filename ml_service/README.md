# ML Service for Security Surveillance System

Advanced machine learning service for security surveillance, providing real-time anomaly detection, violence detection, and intelligent video analysis.

## Features

### Core Capabilities

1. **Real-time Frame Processing**
   - Processes video streams from security cameras
   - Supports both single-frame and batch processing (16-frame windows)

2. **Advanced Violence Detection**
   - Uses MoviNet for action recognition
   - Identifies 16+ types of anomalies including:
     - Fighting, punching, kicking
     - Loitering
     - Crowd gathering
     - Unauthorized access
     - Object theft
     - Weapon detection

3. **Multimodal Analysis**
   - Combined video + audio detection for higher accuracy
   - Audio analysis for gunshots, screams, breaking glass

4. **Zone-Aware Intelligence**
   - Different thresholds and allowed behaviors per zone
   - Time-of-day adaptive detection
   - Self-learning normal patterns for each zone

5. **Self-Learning Feedback Loop**
   - Saves frames for continuous learning
   - Adjusts based on operator feedback (true/false positives)

6. **Smart Frame Processing**
   - Enhances low-light conditions
   - Skips processing of inactive scenes
   - Video tampering detection (frozen/looped feeds)

7. **Secure API with JWT Authentication**
   - All endpoints protected with token auth
   - Role-based access control

## API Endpoints

- `/detect` - Single frame anomaly detection
- `/detect-batch` - Process 16 frames at once (preferred)
- `/audio-detect` - Audio-only anomaly detection
- `/zones` - Get/update zone configurations
- `/feedback` - Submit feedback for continuous learning
- `/threshold` - Manage detection sensitivity
- `/health` - Service health check
- `/supported-anomalies` - List of detectable anomaly types
- `/test-video` - Test detection on sample videos
- `/generate-token` - Generate JWT token for testing

## Setup and Installation

1. Create a virtual environment:
   ```
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

2. Install dependencies:
   ```
   pip install -r requirements.txt
   ```

3. Prepare model directories:
   ```
   mkdir -p resources/learning_data resources/zone_data models
   ```

4. Start the service:
   ```
   ./start_ml_service.sh
   ```

For production use:
   ```
   ./start_ml_service.sh production
   ```

## Environment Variables

- `ML_MODEL_PATH` - Path to model files
- `JWT_SECRET` - Secret key for JWT token signing
- `ML_API_KEY` - API key for token generation

## Usage Example

```python
import requests
import base64
import json

# Get JWT token
token_response = requests.post(
    'http://localhost:5001/generate-token',
    json={'user_id': 'admin', 'api_key': 'test_api_key'}
)
token = token_response.json()['token']

# Prepare image
with open('image.jpg', 'rb') as f:
    img_data = base64.b64encode(f.read()).decode('utf-8')

# Detect anomalies
response = requests.post(
    'http://localhost:5001/detect',
    headers={'x-auth-token': token},
    json={
        'frame': f'data:image/jpeg;base64,{img_data}',
        'camera_id': 'entrance_cam_1',
        'zone': 'entrance'
    }
)

result = response.json()
print(f"Anomaly detected: {result['is_anomaly']}")
print(f"Type: {result['type']}, Confidence: {result['confidence']}")
```

## Contributing

See CONTRIBUTING.md for guidelines on how to contribute to this project. 