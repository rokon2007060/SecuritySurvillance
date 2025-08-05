# Continuous Recording System Fixes

## Overview

This document outlines the comprehensive fixes implemented to resolve the continuous recording issues in the Security Surveillance System. The original system had several architectural flaws that prevented true 24/7 continuous recording.

## Problems Identified

### 1. **File Management Flaw**
- **Issue**: Service overwrote `continuous_recording.mp4` on every restart
- **Impact**: Previous recordings were lost, no true continuity
- **Root Cause**: Same filename used for all sessions

### 2. **Database Recording Records**
- **Issue**: New database entry created for each session
- **Impact**: Multiple disconnected recordings instead of one continuous stream
- **Root Cause**: Session-based recording model

### 3. **FFmpeg Configuration**
- **Issue**: No append mode support
- **Impact**: Couldn't continue recording to existing files
- **Root Cause**: Always created new files

### 4. **Playback API Design**
- **Issue**: Required specific recording ID
- **Impact**: Couldn't play "current" continuous recording
- **Root Cause**: Recording-centric instead of camera-centric design

### 5. **Webcam Recording Issues**
- **Issue**: Webcams not handled properly for continuous recording
- **Impact**: Resource conflicts and poor performance
- **Root Cause**: Same configuration for all camera types

## Solutions Implemented

### 1. **Enhanced Database Schema**

**File**: `backend/models/VideoRecording.js`

**Changes**:
- Added `isContinuous` field for continuous recording identification
- Added `rotationCount` for file rotation tracking
- Added `previousFilePath` for continuity tracking
- Added database indexes for continuous recordings
- Added static methods for continuous recording management

```javascript
// NEW: Continuous recording support
isContinuous: {
  type: Boolean,
  default: false,
  index: true
},
rotationCount: {
  type: Number,
  default: 0
},
previousFilePath: {
  type: String,
  required: false
}
```

### 2. **True Continuous Recording Service**

**File**: `backend/services/automatedRecordingService.js`

**Key Improvements**:
- **File Rotation**: Automatic rotation when files exceed 2GB
- **Append Mode**: FFmpeg configured to append to existing files
- **Archive Management**: Old files moved to archive directory
- **Webcam Optimization**: Lower bitrate and FPS for webcams
- **Single Database Record**: One continuous record per camera

```javascript
// NEW: True continuous recording with file rotation
const continuousFilePath = path.join(recordingDir, 'continuous.mp4');
const archiveDir = path.join(recordingDir, 'archive');

// Check if continuous file exists and handle rotation
let isNewFile = !fs.existsSync(continuousFilePath);
let rotationCount = 0;
let previousFilePath = null;

if (!isNewFile) {
  // Check file size and duration for rotation
  const stats = fs.statSync(continuousFilePath);
  const fileSizeGB = stats.size / (1024 * 1024 * 1024);
  
  // Rotate if file is larger than 2GB
  if (fileSizeGB > 2) {
    // Archive current file and start new one
  }
}
```

### 3. **New Continuous Playback APIs**

**File**: `backend/routes/recordings.js`

**New Endpoints**:
- `GET /api/recordings/camera/:cameraId/continuous` - Stream continuous recording
- `GET /api/recordings/camera/:cameraId/continuous/info` - Get continuous recording info

**Features**:
- Range request support for seeking
- No recording ID required
- Professional streaming headers
- File existence validation

```javascript
// NEW: Continuous playback endpoint
router.get('/camera/:cameraId/continuous', auth, async (req, res) => {
  // Get continuous recording
  const recording = await VideoRecording.getContinuousRecording(cameraId);
  
  // Handle range requests for seeking
  const range = req.headers.range;
  if (range) {
    // Stream specific byte range
  } else {
    // Stream entire file
  }
});
```

### 4. **Enhanced Playback Player**

**File**: `frontend/src/components/EnhancedPlaybackPlayer.js`

**New Features**:
- `isContinuous` prop for continuous playback mode
- Automatic source selection based on playback mode
- Continuous recording info loading
- Proper download handling for continuous files

```javascript
// NEW: Support for continuous playback
const EnhancedPlaybackPlayer = ({ 
  recordingId, 
  cameraId, 
  isContinuous = false // NEW: Support for continuous playback
}) => {
  // Set video source based on playback mode
  if (isContinuous) {
    video.src = `/api/recordings/camera/${cameraId}/continuous`;
  } else {
    video.src = `/api/recordings/camera/${cameraId}/stream/${recordingId}`;
  }
};
```

### 5. **Updated Camera Playback Interface**

**File**: `frontend/src/components/CameraPlayback.js`

**New Features**:
- Continuous recording status display
- "Play Continuous" button
- File size and rotation count display
- Continuous recording information panel

```javascript
// NEW: Handle continuous playback
const handleContinuousPlayback = () => {
  setSelectedRecording({ _id: 'continuous', isContinuous: true });
  setShowPlaybackDialog(true);
};
```

### 6. **File Rotation and Cleanup**

**New Methods**:
- `rotateContinuousFile()` - Handle file rotation
- `cleanupArchivedFiles()` - Clean up old archived files

**Features**:
- Automatic rotation at 2GB file size
- Archive directory management
- Retention period enforcement
- Database record updates

## Webcam-Specific Improvements

### 1. **Resource Management**
- Limited concurrent webcam recordings to 5
- Staggered startup to prevent conflicts
- Enhanced slot waiting mechanism

### 2. **Optimized Configuration**
- Lower bitrate (1500k vs 2000k)
- Lower FPS (25 vs 30)
- Lower resolution (1280x720 vs 1920x1080)

### 3. **Better Error Handling**
- Enhanced fallback mechanisms
- Improved offline detection
- Better resource cleanup

## Key Benefits

### 1. **True 24/7 Recording**
- Single continuous file per camera
- No recording gaps or fragmentation
- Seamless playback from any point

### 2. **Professional File Management**
- Automatic file rotation
- Archive system for historical data
- Proper cleanup and retention

### 3. **Enhanced Playback Experience**
- No recording ID required
- Seamless seeking and scrubbing
- Professional streaming with range support

### 4. **Better Resource Management**
- Optimized for webcam limitations
- Proper concurrent recording limits
- Enhanced error recovery

### 5. **Database Efficiency**
- Single continuous record per camera
- Proper indexing for fast queries
- Reduced database fragmentation

## Usage Examples

### 1. **Start Continuous Recording**
```javascript
// Automatically starts continuous recording for all cameras
await automatedRecordingService.autoStartAllRecordings();
```

### 2. **Play Continuous Recording**
```javascript
// In React component
<EnhancedPlaybackPlayer
  cameraId="camera123"
  isContinuous={true}
  autoPlay={true}
/>
```

### 3. **Get Continuous Recording Info**
```javascript
// API call
const response = await axios.get('/api/recordings/camera/camera123/continuous/info');
console.log(response.data.data.recording.fileStats.sizeString);
```

### 4. **Manual File Rotation**
```javascript
// Rotate file when needed
await automatedRecordingService.rotateContinuousFile(cameraId);
```

## Migration Notes

### 1. **Database Migration**
- New fields added to VideoRecording schema
- Existing recordings remain compatible
- New indexes created automatically

### 2. **File System Changes**
- New archive directory structure
- Continuous.mp4 files created per camera
- Old recording files remain accessible

### 3. **API Compatibility**
- All existing endpoints remain functional
- New endpoints added for continuous playback
- Backward compatibility maintained

## Testing Recommendations

### 1. **File Rotation Testing**
- Create large files to trigger rotation
- Verify archive directory creation
- Check database record updates

### 2. **Playback Testing**
- Test continuous playback with different file sizes
- Verify seeking functionality
- Test range request handling

### 3. **Webcam Testing**
- Test with multiple concurrent webcams
- Verify resource limits
- Test fallback mechanisms

### 4. **Performance Testing**
- Monitor disk usage during rotation
- Test with long-running recordings
- Verify cleanup processes

## Conclusion

These fixes transform the system from a session-based recording model to a true continuous recording system that matches professional NVR/DVR capabilities. The implementation provides:

- **True 24/7 recording** with no gaps
- **Professional file management** with rotation and archiving
- **Seamless playback** without recording ID dependencies
- **Optimized webcam handling** with proper resource management
- **Scalable architecture** for multiple cameras

The system now provides enterprise-grade continuous recording capabilities suitable for professional security surveillance applications. 