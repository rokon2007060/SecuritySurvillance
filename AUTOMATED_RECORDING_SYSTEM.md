# Automated Recording System

## 🎯 **Overview**

The **Automated Recording System** is a professional DVR/NVR-style surveillance recording service that provides **fully automated continuous recording** for all cameras. Unlike traditional manual recording systems, this service operates like a **true surveillance system** - it starts automatically, runs continuously, and recovers from failures without human intervention.

## 🚀 **Key Features**

### **🔄 Full Automation**
- **Auto-start**: All active cameras start recording automatically when the server boots
- **Auto-recovery**: Automatically restarts failed recordings
- **Auto-cleanup**: Automatically deletes old recordings based on retention policy
- **Auto-monitoring**: Continuous health checks and watchdog services

### **📹 Professional DVR/NVR Behavior**
- **Continuous Files**: Single growing MP4 files per camera per time period
- **Automatic Rollover**: New files every 2 hours to prevent corruption
- **2-Hour Retention**: Old recordings automatically deleted after 2 hours
- **MongoDB Indexing**: Fast time-based queries for playback

### **🛡️ Reliability Features**
- **Watchdog Service**: Monitors all recordings and restarts failed ones
- **Health Checks**: Regular monitoring of recording processes
- **Error Recovery**: Automatic restart with exponential backoff
- **Process Monitoring**: Detects stuck FFmpeg processes

## 🏗️ **Architecture**

### **Core Components**

1. **AutomatedRecordingService** (`backend/services/automatedRecordingService.js`)
   - Main service class managing all recording operations
   - Background services (watchdog, cleanup, health checks)
   - Auto-recovery and error handling

2. **Background Services**
   - **Watchdog**: Monitors recordings every 30 seconds
   - **Cleanup**: Deletes old recordings every 30 minutes
   - **Health Check**: Performs health checks every minute

3. **Recording Management**
   - **Auto-start**: Initializes recordings for all active cameras
   - **Rollover**: Creates new files every 2 hours
   - **Indexing**: Stores metadata in MongoDB for fast queries

### **File Structure**
```
uploads/recordings/
├── camera1/
│   ├── continuous_2025-08-03T10-00-00.mp4
│   ├── continuous_2025-08-03T12-00-00.mp4
│   └── continuous_2025-08-03T14-00-00.mp4
├── camera2/
│   ├── continuous_2025-08-03T10-00-00.mp4
│   └── continuous_2025-08-03T12-00-00.mp4
└── ...
```

## 🔧 **Configuration**

### **Service Settings**
```javascript
ROLL_OVER_HOURS = 2;        // New file every 2 hours
RETENTION_HOURS = 2;        // Keep recordings for 2 hours
WATCHDOG_INTERVAL = 30000;  // Check every 30 seconds
CLEANUP_INTERVAL = 30 * 60 * 1000;  // Cleanup every 30 minutes
HEALTH_CHECK_INTERVAL = 60 * 1000;   // Health check every minute
```

### **Recording Settings**
```javascript
{
  format: 'mp4',
  resolution: '1280x720',
  fps: 30,
  videoCodec: 'libx264',
  audioCodec: 'aac',
  videoBitrate: '1000k',
  audioBitrate: '128k'
}
```

## 🎬 **How It Works**

### **1. Server Startup**
```javascript
// When server starts, automatically:
await automatedRecordingService.initialize();
// - Starts watchdog service
// - Starts cleanup service  
// - Starts health check service
// - Auto-starts recordings for all active cameras
```

### **2. Continuous Recording**
```javascript
// For each active camera:
- Creates continuous MP4 file
- Records 24/7 with automatic rollover
- Stores metadata in MongoDB
- Monitors for failures and auto-restarts
```

### **3. Background Services**
```javascript
// Watchdog Service (every 30 seconds):
- Checks if all recordings are active
- Restarts failed recordings
- Monitors for stuck processes

// Cleanup Service (every 30 minutes):
- Finds recordings older than 2 hours
- Deletes old files and database records
- Maintains storage efficiency

// Health Check Service (every minute):
- Updates last health check timestamps
- Logs service status
- Monitors overall system health
```

### **4. Auto-Recovery**
```javascript
// When a recording fails:
- Detects failure via FFmpeg error event
- Waits 5 seconds before restart
- Attempts restart up to 5 times
- Logs all recovery attempts
```

## 📡 **API Endpoints**

### **Recording Management**
```javascript
// Start recording for a camera
POST /api/real-time-recordings/camera/:cameraId/start

// Stop recording for a camera  
POST /api/real-time-recordings/camera/:cameraId/stop

// Restart recording for a camera
POST /api/real-time-recordings/camera/:cameraId/restart

// Get recording session info
GET /api/real-time-recordings/camera/:cameraId/session

// Get all active recordings
GET /api/real-time-recordings/

// Initialize all recordings (admin only)
POST /api/real-time-recordings/initialize
```

### **Playback API**
```javascript
// Get playback info for time range
GET /api/recordings/camera/:cameraId/playback?startTime=&endTime=

// Stream a specific recording
GET /api/recordings/camera/:cameraId/stream/:recordingId

// Get all recordings for a camera
GET /api/recordings/camera/:cameraId
```

## 🎯 **Usage Examples**

### **Frontend Integration**
```javascript
// Auto-start recording for a camera
const startRecording = async (cameraId) => {
  await axios.post(`/api/real-time-recordings/camera/${cameraId}/start`);
};

// Get recording status
const getStatus = async (cameraId) => {
  const response = await axios.get(`/api/real-time-recordings/camera/${cameraId}/session`);
  return response.data;
};

// Play recording
const playRecording = (recordingId, cameraId) => {
  const videoSrc = `/api/recordings/camera/${cameraId}/stream/${recordingId}`;
  // Use in video player
};
```

### **Service Status**
```javascript
// Get service status
const status = automatedRecordingService.getServiceStatus();
console.log(status);
// {
//   isInitialized: true,
//   activeRecordings: 3,
//   watchdogRunning: true,
//   cleanupRunning: true,
//   healthCheckRunning: true
// }
```

## 🔍 **Monitoring & Debugging**

### **Service Logs**
```bash
# Watch service logs
tail -f logs/automated-recording.log

# Check service status
curl http://localhost:5000/api/real-time-recordings/

# Test service health
curl http://localhost:5000/api/health
```

### **Common Issues & Solutions**

1. **Recording Not Starting**
   - Check camera status is 'active'
   - Verify camera stream URL is accessible
   - Check FFmpeg installation

2. **Recording Stops Unexpectedly**
   - Service will auto-restart (up to 5 times)
   - Check logs for specific error messages
   - Verify network connectivity to camera

3. **High CPU Usage**
   - Adjust FFmpeg settings (preset, bitrate)
   - Reduce resolution or frame rate
   - Monitor system resources

4. **Storage Issues**
   - Check disk space
   - Verify cleanup service is running
   - Adjust retention policy if needed

## 🚀 **Deployment**

### **Production Setup**
```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your settings

# 3. Start the service
npm start

# 4. Service will automatically:
# - Start recording for all active cameras
# - Begin background monitoring
# - Handle all automation
```

### **Docker Deployment**
```dockerfile
# The service is designed to run as a background service
# No additional configuration needed beyond standard Node.js setup
```

## 📊 **Performance**

### **Resource Usage**
- **CPU**: ~5-10% per camera (depends on resolution/bitrate)
- **Memory**: ~50-100MB per camera
- **Storage**: ~1-2GB per camera per hour (1080p, 1Mbps)
- **Network**: Depends on camera stream bitrate

### **Scalability**
- **Horizontal**: Add more servers for more cameras
- **Vertical**: Increase server resources for higher quality
- **Storage**: Use network storage for large deployments

## 🔮 **Future Enhancements**

1. **Motion Detection Integration**
   - Only record when motion detected
   - Tag recordings with motion events

2. **Cloud Storage**
   - Upload recordings to cloud storage
   - Hybrid local/cloud storage

3. **Advanced Playback**
   - Multi-camera synchronized playback
   - Timeline-based navigation

4. **Analytics**
   - Recording statistics and analytics
   - Storage usage monitoring

5. **Mobile App**
   - Remote monitoring and playback
   - Push notifications for events

## ✅ **Summary**

The **Automated Recording System** provides:

- ✅ **True automation** - No manual intervention required
- ✅ **Professional reliability** - Auto-recovery and monitoring
- ✅ **Efficient storage** - Automatic cleanup and rollover
- ✅ **Easy integration** - Simple API for frontend integration
- ✅ **Production ready** - Designed for 24/7 operation

This system transforms your surveillance application into a **professional DVR/NVR system** that operates autonomously, just like commercial surveillance systems. 