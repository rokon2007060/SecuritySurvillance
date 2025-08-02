# Multi-threaded Violence Detection System

## Overview

This document describes the enhanced multi-threaded MoviNet A2 violence detection system that has been integrated into the Security Surveillance platform. The new system provides real-time violence detection across multiple camera streams with improved performance, GPU resource management, and temporal smoothing.

## Key Features

### 🔧 Multi-threading Architecture
- **Concurrent Processing**: Handle multiple camera streams simultaneously
- **GPU Resource Management**: Prevent OOM errors with configurable GPU slots
- **Thread-safe Model Inference**: Safe concurrent access to MoviNet A2 model
- **Per-camera Processing Threads**: Dedicated thread per camera for optimal performance

### 🧠 Advanced Detection
- **MoviNet A2 Model**: State-of-the-art temporal action recognition
- **Temporal Smoothing**: Reduces false positives through history analysis
- **Configurable Thresholds**: Adjustable confidence and severity levels
- **Real-time WebSocket Alerts**: Instant notifications when violence is detected

### 📈 Performance Optimization
- **Frame Rate Limiting**: Configurable processing rates per camera
- **Buffer Management**: Efficient frame buffering with automatic overflow handling
- **Background Model Loading**: Non-blocking startup with health checks
- **Graceful Degradation**: Fallback model if MoviNet A2 fails to load

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │     Backend      │    │   ML Service    │
│  (React + WS)   │◄──►│   (Node.js)     │◄──►│ (Multi-threaded) │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                                              │
         │              WebSocket Connection            │
         │              (Port 5002)                     │
         └─────────────────────────────────────────────┘
                         
                    ML Service Components:
                    ┌─────────────────────────┐
                    │   WebSocket Manager     │
                    │   (Real-time frames)    │
                    └─────────────────────────┘
                               │
                    ┌─────────────────────────┐
                    │  Threaded Detector      │
                    │  (MoviNet A2 + GPU)     │
                    └─────────────────────────┘
                               │
                    ┌─────────────────────────┐
                    │  Camera Processors      │
                    │  (One per camera)       │
                    └─────────────────────────┘
```

## Configuration

### Environment Variables

Create a `.env` file in the `ml_service` directory:

```bash
# Service Configuration
ML_SERVICE_PORT=5001
WS_PORT=5002
BACKEND_URL=http://localhost:5000
ML_API_KEY=1122

# Model Configuration
CONFIDENCE_THRESHOLD=0.05
DETECTION_INTERVAL=1.0

# Multi-threading Configuration
MAX_WORKERS=4
MAX_GPU_CONCURRENT=2
MAX_FRAME_RATE=10.0

# GPU Configuration (optional)
CUDA_VISIBLE_DEVICES=0

# Logging
TF_CPP_MIN_LOG_LEVEL=2
```

### Performance Tuning

#### GPU Configuration
- **MAX_GPU_CONCURRENT**: Number of simultaneous GPU inferences (default: 2)
  - Increase for more powerful GPUs
  - Decrease if experiencing OOM errors
  - Monitor with `nvidia-smi`

#### Threading Configuration
- **MAX_WORKERS**: Thread pool size for general processing (default: 4)
- **Frame Buffer Size**: 16 frames per camera (configurable in code)
- **MAX_FRAME_RATE**: Maximum processing rate per camera (default: 10 FPS)

## Installation & Setup

### 1. Install Dependencies

```bash
cd ml_service
pip install -r requirements.txt
```

### 2. Start the System

**Development mode with all services:**
```bash
./start_dev.sh
```

**Production mode:**
```bash
./start.sh
```

### 3. Verify Installation

```bash
# Check ML service health
curl http://localhost:5001/health

# Check system statistics
curl -H "x-auth-token: 1122" http://localhost:5001/stats

# Test violence detection
curl http://localhost:5001/test-video?deterministic=true
```

## Usage

### Frontend Integration

The system automatically integrates with the existing WebcamProcessor component:

1. **Violence detection is enabled by default** for all cameras
2. **Real-time alerts** appear when violence is detected
3. **Processing status indicators** show ML service connection status
4. **Debug information** displays frames processed and detections made

### Manual Testing

#### REST API Testing
```bash
# Single frame detection
curl -X POST http://localhost:5001/detect \
  -H "Content-Type: application/json" \
  -H "x-auth-token: 1122" \
  -d '{
    "camera_id": "camera_1",
    "frame": "data:image/jpeg;base64,<base64_image_data>"
  }'

# System performance metrics
curl -H "x-auth-token: 1122" http://localhost:5001/performance
```

#### Multi-camera Stress Testing
```bash
# Run comprehensive multi-camera test
python ml_service/test_threaded_system.py
```

### WebSocket Protocol

#### Client to Server Messages

**Camera Registration:**
```json
{
  "type": "camera_info",
  "cameraId": "camera_1",
  "cameraName": "Front Door Camera",
  "cameraLocation": "Main Entrance",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Frame Submission:**
```json
{
  "type": "frame",
  "cameraId": "camera_1",
  "frame": "data:image/jpeg;base64,<base64_data>",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

#### Server to Client Messages

**Violence Detection Alert:**
```json
{
  "type": "anomaly_detected",
  "cameraId": "camera_1",
  "data": {
    "type": "physical_assault",
    "confidence": 0.87,
    "severityLevel": "high",
    "eventType": "violence",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "boundingBox": [100, 100, 300, 300]
  }
}
```

**Processing Status:**
```json
{
  "type": "processing_status",
  "status": "processing",
  "cameraId": "camera_1",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Monitoring & Debugging

### System Statistics

Monitor system performance in real-time:

```bash
# Overall system stats
curl -H "x-auth-token: 1122" http://localhost:5001/stats | jq

# Per-camera statistics
curl -H "x-auth-token: 1122" http://localhost:5001/camera/camera_1/stats | jq

# Performance metrics
curl -H "x-auth-token: 1122" http://localhost:5001/performance | jq
```

### Log Files

Monitor service logs:

```bash
# ML service logs (most important)
tail -f logs/ml_service.log

# All service logs
tail -f logs/*.log
```

### GPU Monitoring

Monitor GPU usage:

```bash
# Real-time GPU monitoring
watch -n 1 nvidia-smi

# GPU memory usage
nvidia-smi --query-gpu=memory.total,memory.used,memory.free --format=csv
```

### Health Checks

#### Automated Health Monitoring
```bash
#!/bin/bash
# health_check.sh

echo "🏥 System Health Check"
echo "====================="

# ML Service
if curl -s http://localhost:5001/health | grep -q "healthy"; then
  echo "✅ ML Service: Healthy"
else
  echo "❌ ML Service: Unhealthy"
fi

# WebSocket Service
if nc -z localhost 5002; then
  echo "✅ WebSocket Service: Running"
else
  echo "❌ WebSocket Service: Down"
fi

# Backend Service
if curl -s http://localhost:5000/api/health | grep -q "ok"; then
  echo "✅ Backend Service: Healthy"
else
  echo "❌ Backend Service: Unhealthy"
fi
```

## Troubleshooting

### Common Issues

#### 1. GPU Out of Memory (OOM)
**Symptoms:** CUDA OOM errors in logs
**Solution:** 
- Reduce `MAX_GPU_CONCURRENT` to 1
- Reduce `MAX_FRAME_RATE`
- Check GPU memory with `nvidia-smi`

#### 2. High CPU Usage
**Symptoms:** System sluggishness, high CPU load
**Solution:**
- Reduce `MAX_WORKERS`
- Limit number of active cameras
- Increase `DETECTION_INTERVAL`

#### 3. WebSocket Connection Issues
**Symptoms:** Frontend shows "ML Offline"
**Solution:**
- Check ML service logs: `tail -f logs/ml_service.log`
- Verify port 5002 is not blocked
- Restart ML service

#### 4. Model Loading Failures
**Symptoms:** "model_not_loaded" responses
**Solution:**
- Check internet connection (for TensorFlow Hub downloads)
- Verify TensorFlow installation
- Check available disk space
- Review ML service startup logs

### Performance Optimization

#### For Limited GPU Resources
```bash
export MAX_GPU_CONCURRENT=1
export MAX_WORKERS=2
export MAX_FRAME_RATE=5.0
```

#### For High-Performance Systems
```bash
export MAX_GPU_CONCURRENT=4
export MAX_WORKERS=8
export MAX_FRAME_RATE=15.0
```

#### For CPU-Only Systems
The system automatically falls back to CPU processing, but performance will be significantly slower.

## API Reference

### REST Endpoints

| Endpoint | Method | Auth Required | Description |
|----------|--------|---------------|-------------|
| `/health` | GET | No | Service health check |
| `/stats` | GET | Yes | System statistics |
| `/performance` | GET | Yes | Performance metrics |
| `/detect` | POST | Yes | Single frame detection |
| `/detect-batch` | POST | Yes | Batch frame detection |
| `/cameras` | GET | Yes | List registered cameras |
| `/camera/{id}/stats` | GET | Yes | Camera-specific stats |
| `/camera/{id}/register` | POST | Yes | Register camera |
| `/camera/{id}/unregister` | POST | Yes | Unregister camera |
| `/test-video` | GET | No | Test endpoint |
| `/config` | GET | Yes | Current configuration |
| `/shutdown` | POST | Yes | Graceful shutdown |

### Authentication

All protected endpoints require the `x-auth-token` header:
```bash
curl -H "x-auth-token: 1122" http://localhost:5001/stats
```

## Development

### Adding New Violence Classes

To add support for new violence types:

1. Update `violence_class_indices` in `threaded_movinet_detector.py`
2. Add mappings in `violence_class_names`
3. Define severity levels in `severity_mapping`

### Custom Detection Logic

To implement custom detection logic:

1. Extend the `CameraProcessor` class
2. Override `_process_frame_sequence` method
3. Implement custom temporal analysis

### Testing

Run the comprehensive test suite:

```bash
python ml_service/test_threaded_system.py
```

## Support

### Logs to Check
1. `logs/ml_service.log` - Primary ML service logs
2. `logs/backend.log` - Backend API logs  
3. `logs/frontend.log` - Frontend build/runtime logs

### Debug Commands
```bash
# Test model loading
python -c "from ml_service.app.services.threaded_movinet_detector import get_threaded_detector; d = get_threaded_detector(); print('Model loaded:', d.model_loaded)"

# Test WebSocket connectivity
python -c "import websocket; ws = websocket.create_connection('ws://localhost:5002'); print('Connected'); ws.close()"

# Verify TensorFlow GPU support
python -c "import tensorflow as tf; print('GPU available:', tf.config.list_physical_devices('GPU'))"
```

For additional support, check the project repository issues or contact the development team. 