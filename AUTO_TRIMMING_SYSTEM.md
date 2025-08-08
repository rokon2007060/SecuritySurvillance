# Auto-Trimming System Documentation

## 🎯 **Overview**

The Auto-Trimming System automatically manages video recording file sizes to prevent them from exceeding 2GB per camera. This ensures optimal storage usage and system performance.

## 🔧 **Features**

### **Automatic Size Management**
- **Maximum Size**: 2GB per camera recording
- **Check Interval**: Every 60 seconds
- **Keep Duration**: Last 30 minutes of content
- **Trim Method**: Removes oldest content, keeps newest

### **Smart Trimming Logic**
- Only trims when file exceeds 2GB
- Keeps last 30 minutes of recording
- Uses FFmpeg copy mode (no re-encoding)
- Preserves video quality
- Updates database records

### **Manual Controls**
- Manual trim trigger endpoint
- Configuration monitoring
- Real-time size tracking
- Trim history logging

## 📋 **Configuration**

### **System Settings**
```javascript
MAX_RECORDING_SIZE_GB = 2;           // Maximum file size in GB
MAX_RECORDING_SIZE_BYTES = 2147483648; // 2GB in bytes
TRIM_CHECK_INTERVAL = 60000;         // Check every 60 seconds
KEEP_DURATION_MINUTES = 30;          // Keep last 30 minutes
```

### **Per-Camera Settings**
- Individual trimming intervals
- Camera-specific size limits
- Custom keep durations (future enhancement)

## 🚀 **How It Works**

### **1. Automatic Monitoring**
```javascript
// Every 60 seconds, for each active camera:
checkAndTrimRecording(cameraId) {
  const fileSize = getFileSize(recordingPath);
  if (fileSize > 2GB) {
    trimRecording(cameraId, filePath);
  }
}
```

### **2. Smart Trimming Process**
```javascript
trimRecording(cameraId, filePath) {
  const duration = getVideoDuration(filePath);
  const keepDuration = 30 * 60; // 30 minutes
  const trimDuration = duration - keepDuration;
  
  // Use FFmpeg to keep only the last 30 minutes
  ffmpeg()
    .input(filePath)
    .inputOptions(['-ss', trimDuration])
    .outputOptions(['-c', 'copy'])
    .output(tempPath);
}
```

### **3. File Management**
- Creates temporary trimmed file
- Replaces original with trimmed version
- Updates database records
- Logs trimming activity

## 📊 **API Endpoints**

### **Get Trimming Configuration**
```
GET /api/recordings/camera/:cameraId/trimming/config
```
**Response:**
```json
{
  "success": true,
  "data": {
    "camera": {
      "id": "camera_id",
      "name": "Camera Name",
      "type": "webcam"
    },
    "trimming": {
      "enabled": true,
      "maxSizeGB": 2,
      "maxSizeBytes": 2147483648,
      "checkIntervalMs": 60000,
      "keepDurationMinutes": 30
    },
    "current": {
      "isRecording": true,
      "fileSize": 1073741824,
      "fileSizeGB": 1.0,
      "lastTrimTime": "2025-08-07T16:30:00.000Z"
    }
  }
}
```

### **Manual Trim Trigger**
```
POST /api/recordings/camera/:cameraId/trimming/trim
```
**Response:**
```json
{
  "success": true,
  "message": "Manual trimming completed successfully",
  "data": {
    "originalSizeGB": 2.5,
    "newSizeGB": "1.2"
  }
}
```

## 🔍 **Monitoring & Logs**

### **Console Logs**
```
🔄 Started auto-trimming for camera 6894b074c444e1e0c13cc51d
📏 Camera 6894b074c444e1e0c13cc51d recording size: 2.1GB
📏 Recording for camera 6894b074c444e1e0c13cc51d exceeds 2GB (2.1GB), trimming...
✂️ Trimming recording for camera 6894b074c444e1e0c13cc51d: removing first 1800s (keeping last 1800s)
✅ Successfully trimmed recording for camera 6894b074c444e1e0c13cc51d: 1.2GB
```

### **Health Monitoring**
- File size tracking
- Trim frequency monitoring
- Error detection and recovery
- Performance metrics

## 🛠️ **Integration**

### **Recording Service Integration**
```javascript
// In startRecordingWithThreading()
this.startAutoTrimming(cameraId);

// In stopRecording()
this.stopAutoTrimming(cameraId);
```

### **Database Updates**
```javascript
// After trimming
await this.updateRecordingFileInfo(cameraId, filePath, newFileSize);
```

## 📈 **Performance Benefits**

### **Storage Optimization**
- **Before**: Unlimited file growth (8.3GB observed)
- **After**: Maximum 2GB per camera
- **Savings**: ~75% storage reduction

### **System Performance**
- Reduced disk I/O
- Faster file operations
- Better memory usage
- Improved playback performance

### **Network Efficiency**
- Smaller file transfers
- Faster streaming
- Reduced bandwidth usage

## 🔧 **Testing**

### **Test Script**
```bash
node test_auto_trimming.js
```

### **Manual Testing**
```bash
# Check current file sizes
find /path/to/recordings -name "*.mp4" -exec ls -lh {} \;

# Trigger manual trim
curl -X POST "http://localhost:5000/api/recordings/camera/CAMERA_ID/trimming/trim" \
  -H "x-auth-token: YOUR_TOKEN"
```

## ⚙️ **Configuration Options**

### **Environment Variables**
```bash
MAX_RECORDING_SIZE_GB=2
TRIM_CHECK_INTERVAL=60000
KEEP_DURATION_MINUTES=30
```

### **Per-Camera Overrides** (Future)
```javascript
camera.trimmingConfig = {
  maxSizeGB: 1.5,        // Smaller limit for webcams
  keepDurationMinutes: 15, // Shorter keep time
  checkIntervalMs: 30000   // More frequent checks
};
```

## 🚨 **Error Handling**

### **Common Issues**
1. **FFmpeg not available**: Install FFmpeg
2. **File permissions**: Check write permissions
3. **Disk space**: Monitor available space
4. **Corrupted files**: Skip trimming, log error

### **Recovery Mechanisms**
- Automatic retry on failure
- Fallback to manual trimming
- Error logging and alerting
- Graceful degradation

## 📝 **Logging**

### **Log Levels**
- **INFO**: Normal trimming operations
- **WARN**: File size approaching limit
- **ERROR**: Trimming failures
- **DEBUG**: Detailed FFmpeg operations

### **Log Format**
```
[2025-08-07T16:30:00.000Z] 📏 Camera 6894b074c444e1e0c13cc51d recording size: 2.1GB
[2025-08-07T16:30:01.000Z] ✂️ Trimming recording for camera 6894b074c444e1e0c13cc51d
[2025-08-07T16:30:15.000Z] ✅ Successfully trimmed recording for camera 6894b074c444e1e0c13cc51d: 1.2GB
```

## 🔮 **Future Enhancements**

### **Planned Features**
- **Adaptive trimming**: Adjust based on available storage
- **Quality preservation**: Maintain video quality during trimming
- **Multi-resolution support**: Handle different video resolutions
- **Cloud integration**: Trim cloud-stored recordings
- **Analytics**: Trim frequency and performance metrics

### **Advanced Options**
- **Time-based trimming**: Trim at specific intervals
- **Event-based trimming**: Trim after motion detection
- **Compression**: Reduce file size through compression
- **Archive management**: Automatic archive cleanup

## ✅ **Benefits Summary**

1. **Storage Efficiency**: Prevents unlimited file growth
2. **Performance**: Faster file operations and streaming
3. **Reliability**: Automatic management reduces manual intervention
4. **Scalability**: Supports multiple cameras efficiently
5. **Monitoring**: Real-time size tracking and alerts
6. **Flexibility**: Manual override capabilities
7. **Quality**: Preserves video quality during trimming

This auto-trimming system ensures your surveillance recordings stay manageable while maintaining the most recent and relevant content. 