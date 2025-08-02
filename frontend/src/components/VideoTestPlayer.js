import React, { useState, useRef, useEffect } from 'react';
import {
  Box, Typography, Paper, Button, LinearProgress, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions,
  List, ListItem, ListItemText, Chip, Fade
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Replay as ReplayIcon,
  Warning as AlertIcon,
  Stop as StopIcon
} from '@mui/icons-material';
import axios from 'axios';

const VideoTestPlayer = ({ open, onClose, testVideo = 'violence.mp4' }) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [detections, setDetections] = useState([]);
  const [analysisResults, setAnalysisResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeDetection, setActiveDetection] = useState(null);
  const [videoLoaded, setVideoLoaded] = useState(false);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (open) {
      setCurrentTime(0);
      setDetections([]);
      setAnalysisResults(null);
      setError(null);
      setActiveDetection(null);
      setVideoLoaded(false);
      setIsPlaying(false);
      
      // Start analysis when dialog opens
      analyzeVideo();
    }
  }, [open, testVideo]);

  const analyzeVideo = async () => {
    setLoading(true);
    setError(null);
    
    try {
      console.log(`🎬 Starting analysis of test video: ${testVideo}`);
      
      const response = await axios.get(`http://localhost:5001/test-video-analysis/${testVideo}`, {
        timeout: 60000 // 60 second timeout for video analysis
      });
      
      const results = response.data;
      console.log(`✅ Video analysis complete:`, results);
      
      setAnalysisResults(results);
      setDetections(results.detections || []);
      
      if (results.detections && results.detections.length > 0) {
        console.log(`🚨 Found ${results.detections.length} violence incidents:`);
        results.detections.forEach((detection, i) => {
          console.log(`  ${i + 1}. ${detection.type} at ${detection.timestamp.toFixed(1)}s (${(detection.confidence * 100).toFixed(1)}%)`);
        });
      } else {
        console.log(`ℹ️ No violence detected in ${testVideo}`);
      }
      
    } catch (err) {
      console.error('❌ Video analysis failed:', err);
      setError(err.response?.data?.error || err.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      setCurrentTime(time);
      
      // Check if we're at a detection timestamp
      const currentDetection = detections.find(detection => 
        Math.abs(detection.timestamp - time) < 2.0 // Within 2 seconds
      );
      
      if (currentDetection && currentDetection !== activeDetection) {
        setActiveDetection(currentDetection);
        console.log(`🚨 Detection triggered at ${time.toFixed(1)}s:`, currentDetection);
        
        // Clear detection after 3 seconds
        setTimeout(() => {
          setActiveDetection(null);
        }, 3000);
      }
    }
  };

  const handleVideoLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      setVideoLoaded(true);
      console.log(`📹 Video loaded: ${videoRef.current.duration.toFixed(1)}s duration`);
    }
  };

  const handlePlayPause = () => {
    if (!videoRef.current || !videoLoaded) return;
    
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
      console.log('⏸️ Video paused');
    } else {
      videoRef.current.play();
      setIsPlaying(true);
      console.log('▶️ Video playing');
    }
  };

  const handleRestart = () => {
    if (!videoRef.current || !videoLoaded) return;
    
    videoRef.current.currentTime = 0;
    setCurrentTime(0);
    setActiveDetection(null);
    console.log('🔄 Video restarted');
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'error';
      case 'critical': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'default';
    }
  };

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: { minHeight: '70vh' }
      }}
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <AlertIcon color="error" />
          Violence Detection Test - {testVideo}
        </Box>
      </DialogTitle>
      
      <DialogContent>
        {loading && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="body2" gutterBottom>
              Analyzing video with MoviNet A2 model...
            </Typography>
            <LinearProgress />
          </Box>
        )}
        
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}
        
        {/* Video Player */}
        <Box sx={{ position: 'relative', mb: 3 }}>
          <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
            <Box sx={{ position: 'relative', backgroundColor: '#000' }}>
              <video
                ref={videoRef}
                width="100%"
                height="400"
                style={{ display: 'block' }}
                onTimeUpdate={handleVideoTimeUpdate}
                onLoadedMetadata={handleVideoLoadedMetadata}
                onEnded={() => setIsPlaying(false)}
              >
                <source 
                  src={`http://localhost:5001/test-videos/${testVideo}`} 
                  type="video/mp4" 
                />
                Your browser does not support the video tag.
              </video>
              
              {/* Detection Overlay */}
              {activeDetection && (
                <Fade in={true}>
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 16,
                      left: 16,
                      right: 16,
                      padding: 2,
                      backgroundColor: 'rgba(0, 0, 0, 0.8)',
                      color: 'white',
                      borderRadius: 1,
                      border: activeDetection.severity === 'high' ? '2px solid #ff0000' : 
                             activeDetection.severity === 'medium' ? '2px solid #ff9900' : 
                             '2px solid #ffff00',
                      zIndex: 10
                    }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#ff4444' }}>
                      🚨 {activeDetection.type.toUpperCase()} DETECTED!
                    </Typography>
                    <Typography variant="body2">
                      Confidence: {(activeDetection.confidence * 100).toFixed(1)}% | 
                      Severity: {activeDetection.severity} | 
                      Time: {formatTime(activeDetection.timestamp)}
                    </Typography>
                  </Box>
                </Fade>
              )}
              
              {/* Loading overlay */}
              {loading && (
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    zIndex: 5
                  }}
                >
                  <Box sx={{ textAlign: 'center' }}>
                    <LinearProgress sx={{ mb: 2, width: 200 }} />
                    <Typography>Analyzing video...</Typography>
                  </Box>
                </Box>
              )}
            </Box>
            
            {/* Video Controls */}
            <Box sx={{ p: 2, backgroundColor: '#f5f5f5' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <Button
                  variant="contained"
                  startIcon={isPlaying ? <PauseIcon /> : <PlayIcon />}
                  onClick={handlePlayPause}
                  disabled={!videoLoaded || loading}
                  size="small"
                >
                  {isPlaying ? 'Pause' : 'Play'}
                </Button>
                
                <Button
                  variant="outlined"
                  startIcon={<ReplayIcon />}
                  onClick={handleRestart}
                  disabled={!videoLoaded || loading}
                  size="small"
                >
                  Restart
                </Button>
                
                <Typography variant="caption" sx={{ ml: 'auto' }}>
                  {formatTime(currentTime)} / {formatTime(duration)}
                </Typography>
              </Box>
              
              {/* Progress bar */}
              <LinearProgress 
                variant="determinate" 
                value={duration > 0 ? (currentTime / duration) * 100 : 0}
                sx={{ height: 6, borderRadius: 3 }}
              />
            </Box>
          </Paper>
        </Box>
        
        {/* Analysis Results */}
        {analysisResults && (
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="h6" gutterBottom>
              Analysis Results
            </Typography>
            
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 2, mb: 2 }}>
              <Box>
                <Typography variant="body2" color="text.secondary">Duration</Typography>
                <Typography variant="body1">{analysisResults.duration.toFixed(1)}s</Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">Frames Processed</Typography>
                <Typography variant="body1">{analysisResults.frames_processed}</Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">Violence Incidents</Typography>
                <Typography variant="body1" color={detections.length > 0 ? 'error.main' : 'success.main'}>
                  {analysisResults.violence_incidents}
                </Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">FPS</Typography>
                <Typography variant="body1">{analysisResults.fps.toFixed(1)}</Typography>
              </Box>
            </Box>
            
            {detections.length > 0 ? (
              <>
                <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>
                  Violence Detections:
                </Typography>
                
                <List dense sx={{ maxHeight: 200, overflow: 'auto' }}>
                  {detections.map((detection, idx) => (
                    <ListItem key={idx} divider>
                      <ListItemText 
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                              {detection.type}
                            </Typography>
                            <Chip 
                              label={`${(detection.confidence * 100).toFixed(1)}%`}
                              size="small"
                              color={getSeverityColor(detection.severity)}
                            />
                            <Chip 
                              label={detection.severity}
                              size="small"
                              variant="outlined"
                            />
                          </Box>
                        }
                        secondary={`Time: ${formatTime(detection.timestamp)} | Frame: ${detection.frame}`}
                      />
                    </ListItem>
                  ))}
                </List>
              </>
            ) : (
              <Alert severity="success" sx={{ mt: 2 }}>
                No violence detected in this video.
              </Alert>
            )}
          </Paper>
        )}
        
        {/* Instructions */}
        <Paper variant="outlined" sx={{ p: 2, backgroundColor: '#f8f9fa' }}>
          <Typography variant="subtitle2" gutterBottom>
            How this test works:
          </Typography>
          <Typography variant="body2" component="div">
            • The video is processed using the MoviNet A2 model<br/>
            • Frames are analyzed in batches of 16 for temporal analysis<br/>
            • Violence detection alerts appear in real-time during playback<br/>
            • Detection confidence and severity are shown for each incident<br/>
            • This is the same ML model used for live camera feeds
          </Typography>
        </Paper>
      </DialogContent>
      
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button 
          onClick={analyzeVideo} 
          variant="contained"
          disabled={loading}
        >
          Re-analyze Video
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default VideoTestPlayer; 