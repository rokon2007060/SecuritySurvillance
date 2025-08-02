# Video Recording and Playback System

## Overview

The Security Surveillance System now includes a comprehensive video recording and playback system that automatically records all camera feeds and provides advanced playback capabilities with YouTube-like controls.

## Features

### 🎬 Automatic Recording
- **Real-time Recording**: Automatically starts recording when cameras come online
- **Continuous Recording**: Records continuously while cameras are active
- **Automatic Stop**: Stops recording when cameras go offline
- **2-Hour Retention**: Automatically deletes recordings older than 2 hours
- **MongoDB Atlas Storage**: All recordings stored in cloud database using GridFS

### 🎮 Advanced Playback Controls
- **YouTube-like Interface**: Familiar video player with modern controls
- **Speed Control**: Playback speeds from 0.25x to 4x (0.25x, 0.5x, 0.75x, 1x, 1.25x, 1.5x, 2x, 3x, 4x)
- **Time Skipping**: Quick skip buttons for 5s, 10s, 30s, 1m, 5m
- **Timeline Navigation**: Click anywhere on progress bar to seek
- **Volume Control**: Mute/unmute and volume slider
- **Fullscreen Support**: Fullscreen playback mode
- **Buffering Indicator**: Visual feedback during video loading

### 📹 Recording Management
- **Per-Camera Recordings**: Each camera has its own recording history
- **Metadata Storage**: Recording duration, file size, timestamps stored
- **Automatic Cleanup**: Old recordings automatically removed
- **Recording Status**: Real-time status of active recordings

## Architecture

### Backend Components

#### 1. VideoRecording Model (`backend/models/VideoRecording.js`)
```javascript
{
  cameraId: ObjectId,        // Reference to camera
  filename: String,          // GridFS filename
  fileId: ObjectId,          // GridFS file ID
  startTime: Date,           // Recording start time
  endTime: Date,             // Recording end time
  duration: Number,          // Duration in seconds
  fileSize: Number,          // File size in bytes
  resolution: {              // Video resolution
    width: Number,
    height: Number
  },
  fps: Number,               // Frames per second
  bitrate: Number,           // Video bitrate
  format: String,            // Video format (mp4)
  status: String,            // recording, completed, error, deleted
  isActive: Boolean          // Whether recording is active
}
```

#### 2. VideoRecordingController (`backend/controllers/videoRecordingController.js`)
- **startRecording()**: Start recording for a camera
- **stopRecording()**: Stop recording for a camera
- **getRecordings()**: Get recordings for a camera
- **getRecordingStream()**: Stream video for playback
- **getRecordingMetadata()**: Get recording metadata
- **cleanupOldRecordings()**: Remove old recordings

#### 3. RecordingSchedulerService (`backend/services/recordingSchedulerService.js`)
- **Automatic Management**: Monitors camera status and manages recordings
- **Status Monitoring**: Checks camera online/offline status every 30 seconds
- **Auto Start/Stop**: Automatically starts/stops recordings based on camera status
- **Retention Policy**: Enforces 2-hour retention policy

#### 4. Recording Routes (`backend/routes/recordings.js`)
- `GET /api/recordings/camera/:cameraId` - Get recordings for camera
- `GET /api/recordings/:recordingId` - Get recording metadata
- `GET /api/recordings/:recordingId/stream` - Stream video for playback
- `POST /api/recordings/camera/:cameraId/start` - Start recording
- `POST /api/recordings/camera/:cameraId/stop` - Stop recording
- `GET /api/recordings/scheduler/status` - Get scheduler status
- `POST /api/recordings/scheduler/start` - Start scheduler
- `POST /api/recordings/scheduler/stop` - Stop scheduler

### Frontend Components

#### 1. VideoPlayback Component (`frontend/src/components/VideoPlayback.js`)
- **Video Player**: HTML5 video element with custom controls
- **Playback Controls**: Play, pause, stop, seek, volume
- **Speed Control**: Dropdown for playback speed selection
- **Time Display**: Current time / total duration
- **Recordings List**: Grid view of available recordings
- **Error Handling**: User-friendly error messages

#### 2. Camera Integration (`frontend/src/pages/Cameras.js`)
- **Playback Tab**: New tab in camera detail view
- **Playback Button**: Direct access to playback from camera grid
- **Recording Status**: Visual indicators for recording status

## Storage System

### MongoDB Atlas GridFS
- **Cloud Storage**: All recordings stored in MongoDB Atlas
- **GridFS Bucket**: `videoRecordings` bucket for video files
- **Automatic Chunking**: Large files automatically chunked
- **Metadata Storage**: File metadata stored with recordings
- **Streaming Support**: Efficient video streaming for playback

### File Structure
```
videoRecordings.files Collection:
{
  _id: ObjectId,
  filename: String,
  chunkSize: Number,
  length: Number,
  uploadDate: Date,
  metadata: {
    cameraId: String,
    recordingId: String,
    startTime: Date,
    endTime: Date,
    duration: Number,
    originalName: String
  }
}

videoRecordings.chunks Collection:
{
  _id: ObjectId,
  files_id: ObjectId,
  n: Number,
  data: BinData
}
```

## Recording Process

### 1. Camera Online Detection
```javascript
// VideoStreamController automatically starts recording
exports.handleStream = async (ws, req) => {
  const cameraId = req.params.cameraId;
  
  // Start recording automatically when camera comes online
  try {
    await VideoRecordingController.startRecording(cameraId);
    console.log(`🎬 Auto-started recording for camera ${cameraId}`);
  } catch (recordingError) {
    console.error(`❌ Failed to auto-start recording for camera ${cameraId}:`, recordingError);
  }
  
  // Continue with video streaming...
};
```

### 2. FFmpeg Recording
```javascript
// Create FFmpeg command for recording
const command = ffmpeg()
  .input(inputSource)           // Camera stream source
  .videoCodec('libx264')        // H.264 video codec
  .audioCodec('aac')            // AAC audio codec
  .size('1280x720')             // 720p resolution
  .fps(30)                      // 30 FPS
  .videoBitrate('1000k')        // 1 Mbps video
  .audioBitrate('128k')         // 128 kbps audio
  .format('mp4')                // MP4 container
  .outputOptions([
    '-preset ultrafast',        // Fast encoding
    '-tune zerolatency',        // Low latency
    '-g 30',                    // GOP size
    '-movflags +faststart'      // Web optimization
  ])
  .output(outputPath);
```

### 3. GridFS Storage
```javascript
// Store file in GridFS
const uploadStream = videoBucket.openUploadStream(recording.filename, {
  metadata: {
    cameraId: cameraId,
    recordingId: recording._id.toString(),
    startTime: recording.startTime,
    endTime: recording.endTime,
    duration: duration,
    originalName: recording.filename
  }
});

const readStream = fs.createReadStream(tempFilePath);
readStream.pipe(uploadStream);
```

### 4. Automatic Cleanup
```javascript
// Clean up old recordings (keep only 2 hours)
const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

const oldRecordings = await VideoRecording.find({
  cameraId,
  endTime: { $lt: twoHoursAgo },
  isActive: true
});

for (const recording of oldRecordings) {
  recording.isActive = false;
  recording.status = 'deleted';
  await recording.save();
}
```

## Playback System

### 1. Video Streaming
```javascript
// Stream video for playback with range support
router.get('/:recordingId/stream', auth, async (req, res) => {
  const { recordingId } = req.params;
  
  // Get recording metadata
  const metadata = await VideoRecordingController.getRecordingMetadata(recordingId);
  
  // Set headers for video streaming
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  
  // Handle range requests for seeking
  const range = req.headers.range;
  if (range) {
    // Stream specific range for seeking
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : metadata.fileSize - 1;
    
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${metadata.fileSize}`);
    res.setHeader('Content-Length', end - start + 1);
  }
  
  // Get video stream and pipe to response
  const videoStream = await VideoRecordingController.getRecordingStream(recordingId);
  videoStream.pipe(res);
});
```

### 2. Frontend Player
```javascript
// Video player with custom controls
const VideoPlayback = ({ cameraId }) => {
  const [recordings, setRecordings] = useState([]);
  const [selectedRecording, setSelectedRecording] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  
  // Load video when recording is selected
  const loadVideo = (recording) => {
    if (videoRef.current) {
      const token = localStorage.getItem('token');
      videoRef.current.src = `http://localhost:5000/api/recordings/${recording._id}/stream?token=${token}`;
      videoRef.current.load();
    }
  };
  
  // Handle playback rate change
  const handlePlaybackRateChange = (newRate) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = newRate;
      setPlaybackRate(newRate);
    }
  };
  
  // Handle time skipping
  const handleSkip = (seconds) => {
    if (videoRef.current) {
      const newTime = Math.max(0, Math.min(videoRef.current.currentTime + seconds, videoRef.current.duration));
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };
};
```

## Usage

### Starting the System
1. **Backend**: The recording system starts automatically when the server starts
2. **Frontend**: Access recordings through the Cameras page
3. **Automatic Recording**: Cameras automatically start recording when they come online

### Accessing Recordings
1. **Camera Grid**: Click "Playback" button on any camera card
2. **Camera Detail**: Go to camera detail view and click "Playback" tab
3. **Recordings List**: View all available recordings for the camera
4. **Playback**: Click on any recording to start playback

### Playback Controls
- **Play/Pause**: Click play button or spacebar
- **Stop**: Click stop button to return to beginning
- **Seek**: Click on progress bar or use skip buttons
- **Speed**: Click speed indicator to change playback rate
- **Volume**: Use volume slider or mute button
- **Fullscreen**: Click fullscreen button

### Admin Functions
- **Scheduler Status**: Check recording scheduler status
- **Manual Control**: Start/stop recordings manually
- **Cleanup**: Manually trigger cleanup of old recordings
- **System Restart**: Restart recording scheduler

## Configuration

### Environment Variables
```bash
# MongoDB Atlas connection
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database

# Recording settings
RECORDING_RETENTION_HOURS=2
RECORDING_CHECK_INTERVAL=30000
RECORDING_SEGMENT_DURATION=300
```

### Recording Settings
```javascript
// Per-camera recording settings
recordingSettings: {
  enabled: true,           // Enable recording
  schedule: '24/7',        // Recording schedule
  retention: 30,           // Days to keep recordings
  motionOnly: false        // Record only on motion
}
```

## Troubleshooting

### Common Issues

1. **Recording Not Starting**
   - Check camera status is 'active'
   - Verify FFmpeg is installed
   - Check MongoDB connection
   - Review server logs for errors

2. **Playback Issues**
   - Verify recording exists in database
   - Check GridFS file integrity
   - Ensure proper authentication
   - Clear browser cache

3. **Storage Issues**
   - Monitor MongoDB Atlas storage usage
   - Check cleanup process is running
   - Verify retention policy settings

4. **Performance Issues**
   - Reduce video quality for better performance
   - Increase cleanup frequency
   - Monitor server resources

### Logs
- **Recording Logs**: Check console for recording start/stop messages
- **Scheduler Logs**: Monitor scheduler status and camera checks
- **Error Logs**: Review error messages for troubleshooting

## Future Enhancements

### Planned Features
- **Motion-Based Recording**: Record only when motion is detected
- **Scheduled Recording**: Custom recording schedules per camera
- **Video Analytics**: AI-powered video analysis
- **Cloud Backup**: Additional cloud storage options
- **Mobile App**: Mobile playback support
- **Live Streaming**: Real-time video streaming
- **Video Export**: Download recordings for offline viewing

### Performance Optimizations
- **Video Compression**: Better compression algorithms
- **Caching**: Video caching for faster playback
- **CDN Integration**: Content delivery network for global access
- **Load Balancing**: Multiple server support

## Security

### Access Control
- **Authentication**: All endpoints require valid JWT token
- **Authorization**: Role-based access control for recordings
- **Camera Permissions**: Users can only access assigned cameras
- **Admin Only**: Scheduler control limited to admin users

### Data Protection
- **Encryption**: Video data encrypted in transit and at rest
- **Secure Storage**: MongoDB Atlas with encryption
- **Access Logs**: All access attempts logged
- **Audit Trail**: Complete audit trail for all operations

## API Reference

### Recording Endpoints
```http
GET /api/recordings/camera/:cameraId
GET /api/recordings/:recordingId
GET /api/recordings/:recordingId/stream
POST /api/recordings/camera/:cameraId/start
POST /api/recordings/camera/:cameraId/stop
DELETE /api/recordings/:recordingId
```

### Scheduler Endpoints
```http
GET /api/recordings/scheduler/status
POST /api/recordings/scheduler/start
POST /api/recordings/scheduler/stop
POST /api/recordings/scheduler/restart
POST /api/recordings/scheduler/camera/:cameraId/start
POST /api/recordings/scheduler/camera/:cameraId/stop
```

### Response Formats
```javascript
// Success Response
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}

// Error Response
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message"
}
```

## Conclusion

The video recording and playback system provides a comprehensive solution for surveillance video management with automatic recording, cloud storage, and advanced playback capabilities. The system is designed to be scalable, secure, and user-friendly while maintaining high performance and reliability. 