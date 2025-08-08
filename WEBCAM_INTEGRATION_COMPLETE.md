# WebM Format Implementation for Security Surveillance System

## 🎯 **Overview**

The system has been updated to use **WebM format** instead of MP4 for video recordings. This change provides better browser compatibility, especially for Firefox on Ubuntu, and handles encoding issues more gracefully.

## 🔧 **Key Changes**

### **1. Recording Format**
- **Before**: MP4 with H.264/AAC codecs
- **After**: WebM with VP9/Opus codecs
- **Benefits**: Better browser support, smaller file sizes, better encoding efficiency

### **2. Codec Configuration**
```javascript
// New WebM configuration
this.RECORDING_FORMAT = 'webm';
this.VIDEO_CODEC = 'libvpx-vp9'; // VP9 video codec
this.AUDIO_CODEC = 'libopus'; // Opus audio codec
```

### **3. FFmpeg Settings for WebM**
```javascript
// Enhanced FFmpeg options for WebM
.outputOptions([
  '-f', 'webm', // WebM format
  '-deadline', 'realtime', // For VP9 real-time encoding
  '-cpu-used', '8', // Fastest VP9 encoding
  '-row-mt', '1', // Multi-threaded VP9 encoding
  '-tile-columns', '2', // VP9 tile columns
  '-frame-parallel', '1' // VP9 frame parallel processing
])
```

## 📁 **File Structure Changes**

### **Recording Files**
- **Continuous**: `continuous.webm` (instead of `continuous.mp4`)
- **Archived**: `continuous_[timestamp].webm` (instead of `.mp4`)
- **Segments**: All segment files now use `.webm` extension

### **Directory Structure**
```
backend/uploads/recordings/
├── [camera-id]/
│   ├── continuous.webm          # Active recording
│   ├── archive/
│   │   ├── continuous_1234567890.webm
│   │   └── continuous_1234567891.webm
│   └── segments/
│       ├── segment_001.webm
│       └── segment_002.webm
```

## 🌐 **Browser Compatibility**

### **Firefox (Ubuntu)**
- ✅ **Native WebM support**
- ✅ **VP9 codec support**
- ✅ **Opus audio support**
- ✅ **Better performance**

### **Chrome/Chromium**
- ✅ **Full WebM support**
- ✅ **Hardware acceleration**
- ✅ **Efficient streaming**

### **Safari**
- ⚠️ **Limited WebM support**
- 🔄 **Fallback to MP4 if needed**

## 🔄 **Auto-Trimming with WebM**

### **Size Management**
- **Maximum Size**: 2GB per camera
- **Format**: WebM with VP9/Opus
- **Trim Method**: Removes oldest content, keeps newest 30 minutes
- **Efficiency**: WebM files are typically 20-30% smaller than MP4

### **Trimming Process**
```javascript
// WebM trimming with copy mode (no re-encoding)
ffmpeg()
  .input(filePath)
  .inputOptions([
    '-ss', trimDuration.toString(), // Start from trim point
    '-avoid_negative_ts', 'make_zero'
  ])
  .outputOptions([
    '-c', 'copy', // Copy streams without re-encoding
    '-f', 'webm' // Maintain WebM format
  ])
  .output(tempPath);
```

## 📊 **Performance Benefits**

### **File Size Reduction**
- **VP9 vs H.264**: 20-30% smaller files
- **Opus vs AAC**: Better audio quality at lower bitrates
- **Overall**: 25-35% storage savings

### **Encoding Efficiency**
- **Real-time encoding**: VP9 with `-deadline realtime`
- **Multi-threading**: `-row-mt 1` for parallel processing
- **CPU optimization**: `-cpu-used 8` for fastest encoding

### **Streaming Performance**
- **Better seeking**: WebM has better keyframe distribution
- **Range requests**: Improved partial content delivery
- **Browser caching**: More efficient caching mechanisms

## 🔧 **Configuration Options**

### **Environment Variables**
```bash
# WebM recording configuration
RECORDING_FORMAT=webm
VIDEO_CODEC=libvpx-vp9
AUDIO_CODEC=libopus
MAX_RECORDING_SIZE_GB=2
```

### **FFmpeg Dependencies**
```bash
# Install WebM codecs on Ubuntu
sudo apt update
sudo apt install ffmpeg libvpx-dev libopus-dev
```

## 🚀 **Implementation Status**

### **✅ Completed**
- [x] **Backend recording service** updated to WebM
- [x] **FFmpeg configuration** optimized for VP9/Opus
- [x] **File management** updated for WebM format
- [x] **Streaming routes** updated for WebM
- [x] **Auto-trimming** works with WebM files
- [x] **Archive management** handles WebM files

### **🔄 In Progress**
- [ ] **Frontend video player** WebM compatibility testing
- [ ] **Browser fallback** mechanisms
- [ ] **Performance monitoring** for WebM encoding

### **📋 Planned**
- [ ] **Quality settings** per camera type
- [ ] **Adaptive bitrate** for different network conditions
- [ ] **WebM metadata** enhancement
- [ ] **Backup conversion** tools (WebM ↔ MP4)

## 🧪 **Testing**

### **Test Commands**
```bash
# Test WebM recording
curl -I "http://localhost:5000/api/recordings/camera/[camera-id]/continuous"

# Test WebM streaming
curl -I "http://localhost:5000/api/recordings/camera/[camera-id]/continuous/stream?token=temp-stream-token-2024"

# Check WebM file info
ffprobe -v quiet -print_format json -show_format -show_streams "path/to/continuous.webm"
```

### **Browser Testing**
```html
<!-- Test WebM playback -->
<video controls>
  <source src="/api/recordings/camera/[camera-id]/continuous/stream?token=temp-stream-token-2024" type="video/webm">
  Your browser does not support WebM video.
</video>
```

## 📈 **Monitoring**

### **File Size Tracking**
```javascript
// Monitor WebM file sizes
const stats = fs.statSync(continuousFilePath);
const fileSizeGB = stats.size / (1024 * 1024 * 1024);
console.log(`📊 WebM file size: ${fileSizeGB.toFixed(2)}GB`);
```

### **Encoding Performance**
```javascript
// Monitor VP9 encoding performance
command.on('progress', (progress) => {
  console.log(`📹 VP9 encoding: ${progress.frames} frames, ${progress.timemark}`);
});
```

## 🔍 **Troubleshooting**

### **Common Issues**

#### **1. FFmpeg WebM Support**
```bash
# Check if FFmpeg supports WebM
ffmpeg -codecs | grep -i webm
ffmpeg -codecs | grep -i vp9
ffmpeg -codecs | grep -i opus
```

#### **2. Browser Compatibility**
```javascript
// Check browser WebM support
const video = document.createElement('video');
const canPlayWebM = video.canPlayType('video/webm; codecs="vp9,opus"');
console.log('WebM support:', canPlayWebM);
```

#### **3. File Corruption**
```bash
# Validate WebM file integrity
ffprobe -v error "continuous.webm"
```

## 📚 **References**

### **WebM Documentation**
- [WebM Project](https://www.webmproject.org/)
- [VP9 Encoding Guide](https://developers.google.com/media/vp9)
- [Opus Audio Codec](https://opus-codec.org/)

### **FFmpeg WebM**
- [FFmpeg WebM Encoding](https://trac.ffmpeg.org/wiki/Encode/WebM)
- [VP9 FFmpeg Options](https://ffmpeg.org/ffmpeg-codecs.html#libvpx_002dvp9)

### **Browser Support**
- [Firefox WebM Support](https://developer.mozilla.org/en-US/docs/Web/Media/Formats/Video_codecs)
- [Chrome WebM Support](https://developers.google.com/web/fundamentals/media)

---

**🎯 Result**: The system now uses WebM format with VP9/Opus codecs, providing better browser compatibility, smaller file sizes, and improved encoding efficiency for Firefox on Ubuntu. 