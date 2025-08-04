# Video Recording and Playback System

## Overview

The Security Surveillance System now includes a comprehensive video recording and playback system that automatically records all camera feeds and provides advanced playback capabilities.

## Features

### 🎥 Automatic Recording
- **Continuous Recording**: All cameras automatically start recording when they come online
- **Segment-based Storage**: Recordings are split into 5-minute segments for efficient storage
- **2-Hour Retention**: Automatically deletes recordings older than 2 hours to save storage space
- **Local Storage**: Videos are stored locally in the `uploads/recordings/` directory

### 🎮 Advanced Playback Controls
- **Speed Control**: Playback speeds of 0.5x, 1x, 1.5x, 2x, 3x, and 4x
- **Timeline Scrubbing**: Click on the timeline to jump to any point in the recording
- **Skip Buttons**: YouTube-like skip buttons for 10s, 30s forward/backward
- **Keyboard Shortcuts**: 
  - Space: Play/Pause
  - F: Fullscreen
  - M: Mute
  - ← →: Skip 5s
  - ↑ ↓: Volume control
  - 1-4: Speed control

### 📱 User Interface
- **Playback Tab**: Each camera has a dedicated playback tab
- **Recording History**: View all recordings with filtering options
- **Real-time Status**: Live recording status indicators
- **Download**: Download recordings for offline viewing

## System Architecture

### Backend Components

#### Models
- `VideoRecording.js`: Stores recording metadata and file references
- `Camera.js`: Enhanced with recording settings

#### Services
- `realTimeRecordingService.js`: Manages continuous recording sessions
- `videoStorageService.js`: Handles file storage (local and GridFS)

#### Routes
- `/api/recordings`: CRUD operations for recordings
- `/api/real-time-recordings`: Recording session management

### Frontend Components

#### Components
- `EnhancedPlaybackPlayer.js`: Advanced video player with controls
- `CameraPlayback.js`: Playback interface for each camera
- Updated `Cameras.js`: Integrated playback tab

## API Endpoints

### Recordings
```
GET /api/recordings - Get all recordings with pagination
GET /api/recordings/camera/:cameraId - Get camera recordings
GET /api/recordings/:id - Get specific recording
GET /api/recordings/:id/stream - Stream video file
DELETE /api/recordings/:id - Delete recording
GET /api/recordings/stats/overview - Get statistics
POST /api/recordings/cleanup - Clean up old recordings
```

### Real-time Recording
```
GET /api/real-time-recordings - Get active sessions
GET /api/real-time-recordings/camera/:cameraId/session - Get camera session
POST /api/real-time-recordings/camera/:cameraId/start - Start recording
POST /api/real-time-recordings/camera/:cameraId/stop - Stop recording
POST /api/real-time-recordings/camera/:cameraId/restart - Restart recording
POST /api/real-time-recordings/initialize - Initialize all cameras
POST /api/real-time-recordings/shutdown - Shutdown all recordings
```

## Configuration

### Recording Settings
```javascript
recording: {
  scheduling: {
    retentionHours: 2,        // 2 hours retention
    segmentDuration: 300,     // 5 minutes per segment
    maxSegments: 24          // Maximum segments per camera
  },
  quality: {
    resolution: '1280x720',
    fps: 30,
    videoBitrate: '1000k',
    audioBitrate: '128k'
  }
}
```

### Camera Recording Settings
```javascript
recordingSettings: {
  enabled: true,              // Enable recording
  schedule: '24/7',          // Recording schedule
  retention: 2,              // Hours to keep recordings
  motionOnly: false          // Record only on motion
}
```

## Usage

### Starting the System

1. **Backend**: The recording system automatically initializes when the server starts
2. **Frontend**: Navigate to any camera and click the "Playback" tab

### Recording Management

1. **Automatic Recording**: All active cameras start recording automatically
2. **Manual Control**: Use the start/stop buttons in the playback interface
3. **View Recordings**: Access recordings through the playback tab
4. **Download**: Click the download button to save recordings locally

### Playback Features

1. **Basic Controls**: Play, pause, stop, volume control
2. **Advanced Controls**: Speed control, timeline scrubbing, skip buttons
3. **Keyboard Shortcuts**: Use keyboard for quick navigation
4. **Fullscreen**: Press F or click fullscreen button
5. **Settings**: Access playback settings and keyboard shortcuts

## Storage Management

### Local Storage
- Videos are stored in `backend/uploads/recordings/{cameraId}/`
- File naming: `camera_{cameraId}_segment_{number}_{timestamp}.mp4`
- Automatic cleanup of files older than 2 hours

### Database Storage
- Recording metadata stored in MongoDB
- File paths and metadata indexed for quick queries
- Automatic cleanup of database records

## Performance Considerations

### Storage Optimization
- 5-minute segments reduce memory usage
- 2-hour retention limits storage growth
- Local storage reduces network overhead

### Playback Optimization
- Range requests for efficient streaming
- Buffering indicators for user feedback
- Adaptive quality based on network conditions

## Security Features

### Access Control
- All endpoints require authentication
- User role-based access control
- Secure file streaming with proper headers

### Data Protection
- Local storage prevents external access
- Automatic cleanup prevents data accumulation
- Secure API endpoints with JWT authentication

## Troubleshooting

### Common Issues

1. **Recording Not Starting**
   - Check camera status is 'active'
   - Verify recording settings are enabled
   - Check server logs for FFmpeg errors

2. **Playback Not Working**
   - Verify file exists in storage
   - Check file permissions
   - Ensure proper MIME types

3. **Storage Issues**
   - Check disk space
   - Verify upload directory permissions
   - Monitor cleanup processes

### Debug Commands

```bash
# Test recording system
node backend/scripts/test_recording_system.js

# Check storage usage
du -sh backend/uploads/recordings/

# Monitor recording processes
ps aux | grep ffmpeg
```

## Future Enhancements

### Planned Features
- **Cloud Storage**: Integration with cloud storage providers
- **Motion Detection**: Record only when motion is detected
- **Event Tagging**: Tag recordings with events and annotations
- **Advanced Analytics**: AI-powered video analysis
- **Mobile App**: Mobile playback interface

### Performance Improvements
- **HLS Streaming**: HTTP Live Streaming for better compatibility
- **Video Compression**: Advanced compression algorithms
- **Caching**: Intelligent caching for frequently accessed recordings
- **CDN Integration**: Content delivery network for global access

## Contributing

When contributing to the recording system:

1. **Test Recording**: Always test with real camera feeds
2. **Storage Management**: Consider storage implications
3. **Performance**: Monitor system resources
4. **Security**: Follow security best practices
5. **Documentation**: Update this documentation

## License

This recording system is part of the Security Surveillance System and follows the same license terms. 