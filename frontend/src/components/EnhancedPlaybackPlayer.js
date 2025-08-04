import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  IconButton,
  Slider,
  Typography,
  Button,
  ButtonGroup,
  Tooltip,
  Paper,
  Chip,
  LinearProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  PlayArrow,
  Pause,
  Stop,
  SkipPrevious,
  SkipNext,
  FastForward,
  FastRewind,
  VolumeUp,
  VolumeOff,
  Fullscreen,
  Settings,
  Speed,
  Timeline,
  AccessTime,
  Download,
  Info
} from '@mui/icons-material';
import axios from 'axios';

/**
 * Enhanced Playback Player Component
 * 
 * Features:
 * - Video playback with advanced controls
 * - Speed control (0.5x, 1x, 1.5x, 2x, 3x, 4x)
 * - Timeline scrubbing with preview
 * - YouTube-like skip buttons (5s, 10s, 30s)
 * - Keyboard shortcuts
 * - Fullscreen support
 * - Volume control
 * - Download functionality
 */
const EnhancedPlaybackPlayer = ({ 
  recordingId, 
  cameraId, 
  width = '100%', 
  height = '70vh',
  autoPlay = false,
  showControls = true,
  enableKeyboardShortcuts = true
}) => {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const timelineRef = useRef(null);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [recordingInfo, setRecordingInfo] = useState(null);
  const [buffering, setBuffering] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

  // Load recording info
  useEffect(() => {
    if (recordingId) {
      loadRecordingInfo();
    }
  }, [recordingId]);

  // Set up video element
  useEffect(() => {
    if (videoRef.current && recordingId) {
      setupVideo();
    }
  }, [recordingId]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!enableKeyboardShortcuts) return;

    const handleKeyDown = (e) => {
      if (!videoRef.current) return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skipTime(-5);
          break;
        case 'ArrowRight':
          e.preventDefault();
          skipTime(5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          adjustVolume(0.1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          adjustVolume(-0.1);
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case '1':
        case '2':
        case '3':
        case '4':
          e.preventDefault();
          setPlaybackRate(parseInt(e.key));
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardShortcuts]);

  const loadRecordingInfo = async () => {
    try {
      const response = await axios.get(`/api/recordings/${recordingId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setRecordingInfo(response.data.data);
      }
    } catch (error) {
      console.error('Error loading recording info:', error);
      setError('Failed to load recording information');
    }
  };

  const setupVideo = () => {
    const video = videoRef.current;
    if (!video) return;

    // Set video source for continuous recording
    video.src = `/api/recordings/camera/${cameraId}/stream/${recordingId}`;
    video.preload = 'metadata';

    // Event listeners
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('waiting', () => setBuffering(true));
    video.addEventListener('playing', () => setBuffering(false));
    video.addEventListener('error', handleError);

    if (autoPlay) {
      video.play().catch(console.error);
    }

    setLoading(false);
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video) {
      setDuration(video.duration);
      setLoading(false);
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (video) {
      setCurrentTime(video.currentTime);
    }
  };

  const handleEnded = () => {
    setPlaying(false);
    setCurrentTime(0);
  };

  const handleError = (e) => {
    console.error('Video error:', e);
    setError('Failed to load video');
    setLoading(false);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (playing) {
      video.pause();
      setPlaying(false);
    } else {
      video.play().catch(console.error);
      setPlaying(true);
    }
  };

  const stop = () => {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
      setPlaying(false);
      setCurrentTime(0);
    }
  };

  const skipTime = (seconds) => {
    const video = videoRef.current;
    if (!video) return;

    const newTime = Math.max(0, Math.min(video.currentTime + seconds, video.duration));
    video.currentTime = newTime;
  };

  const seekTo = (time) => {
    const video = videoRef.current;
    if (video) {
      video.currentTime = time;
    }
  };

  const adjustVolume = (delta) => {
    const newVolume = Math.max(0, Math.min(1, volume + delta));
    setVolume(newVolume);
    
    const video = videoRef.current;
    if (video) {
      video.volume = newVolume;
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (video) {
      video.muted = !muted;
      setMuted(!muted);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setFullscreen(true);
    } else {
      document.exitFullscreen();
      setFullscreen(false);
    }
  };

  const downloadRecording = async () => {
    try {
      const response = await axios.get(`/api/recordings/camera/${cameraId}/stream/${recordingId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `continuous_recording_${recordingId}.mp4`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading recording:', error);
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return '00:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTimelineChange = (event, newValue) => {
    seekTo(newValue);
  };

  const handleVolumeChange = (event, newValue) => {
    setVolume(newValue);
    
    const video = videoRef.current;
    if (video) {
      video.volume = newValue;
    }
  };

  const speedOptions = [0.5, 1, 1.5, 2, 3, 4];

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height,
        backgroundColor: '#000'
      }}>
        <LinearProgress sx={{ width: '50%' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height,
        backgroundColor: '#000'
      }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'relative',
        width,
        height,
        backgroundColor: '#000',
        borderRadius: 1,
        overflow: 'hidden'
      }}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain'
        }}
        playsInline
      />

      {/* Buffering indicator */}
      {buffering && (
        <Box sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 10
        }}>
          <LinearProgress />
        </Box>
      )}

      {/* Recording info overlay */}
      {recordingInfo && (
        <Box sx={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 10,
          backgroundColor: 'rgba(0,0,0,0.7)',
          color: 'white',
          padding: 1,
          borderRadius: 1
        }}>
          <Typography variant="caption" display="block">
            {recordingInfo.cameraId?.name || 'Camera'}
          </Typography>
          <Typography variant="caption" display="block">
            {new Date(recordingInfo.startTime).toLocaleString()}
          </Typography>
          <Typography variant="caption" display="block">
            Duration: {formatTime(recordingInfo.duration)}
          </Typography>
        </Box>
      )}

      {/* Controls overlay */}
      {showControls && (
        <Box sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
          padding: 2,
          zIndex: 10
        }}>
          {/* Timeline */}
          <Box sx={{ mb: 2 }}>
            <Slider
              ref={timelineRef}
              value={currentTime}
              max={duration}
              onChange={handleTimelineChange}
              sx={{
                color: 'primary.main',
                '& .MuiSlider-thumb': {
                  width: 16,
                  height: 16
                }
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', color: 'white' }}>
              <Typography variant="caption">
                {formatTime(currentTime)}
              </Typography>
              <Typography variant="caption">
                {formatTime(duration)}
              </Typography>
            </Box>
          </Box>

          {/* Main controls */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* Play/Pause */}
            <IconButton onClick={togglePlay} sx={{ color: 'white' }}>
              {playing ? <Pause /> : <PlayArrow />}
            </IconButton>

            {/* Stop */}
            <IconButton onClick={stop} sx={{ color: 'white' }}>
              <Stop />
            </IconButton>

            {/* Skip buttons */}
            <ButtonGroup size="small" sx={{ ml: 1 }}>
              <Tooltip title="Skip -30s (Shift+Left)">
                <IconButton onClick={() => skipTime(-30)} sx={{ color: 'white' }}>
                  <FastRewind />
                </IconButton>
              </Tooltip>
              <Tooltip title="Skip -10s (Left Arrow)">
                <IconButton onClick={() => skipTime(-10)} sx={{ color: 'white' }}>
                  <SkipPrevious />
                </IconButton>
              </Tooltip>
              <Tooltip title="Skip +10s (Right Arrow)">
                <IconButton onClick={() => skipTime(10)} sx={{ color: 'white' }}>
                  <SkipNext />
                </IconButton>
              </Tooltip>
              <Tooltip title="Skip +30s (Shift+Right)">
                <IconButton onClick={() => skipTime(30)} sx={{ color: 'white' }}>
                  <FastForward />
                </IconButton>
              </Tooltip>
            </ButtonGroup>

            {/* Volume control */}
            <Box sx={{ display: 'flex', alignItems: 'center', ml: 2, minWidth: 100 }}>
              <IconButton onClick={toggleMute} sx={{ color: 'white' }}>
                {muted ? <VolumeOff /> : <VolumeUp />}
              </IconButton>
              <Slider
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
                sx={{ color: 'white', ml: 1 }}
                size="small"
              />
            </Box>

            {/* Playback speed */}
            <Box sx={{ ml: 2 }}>
              <ButtonGroup size="small">
                {speedOptions.map((speed) => (
                  <Tooltip key={speed} title={`${speed}x`}>
                    <Button
                      variant={playbackRate === speed ? 'contained' : 'outlined'}
                      onClick={() => {
                        setPlaybackRate(speed);
                        if (videoRef.current) {
                          videoRef.current.playbackRate = speed;
                        }
                      }}
                      sx={{ 
                        color: 'white',
                        minWidth: 'auto',
                        px: 1
                      }}
                    >
                      {speed}x
                    </Button>
                  </Tooltip>
                ))}
              </ButtonGroup>
            </Box>

            {/* Spacer */}
            <Box sx={{ flexGrow: 1 }} />

            {/* Additional controls */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Tooltip title="Download">
                <IconButton onClick={downloadRecording} sx={{ color: 'white' }}>
                  <Download />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Settings">
                <IconButton onClick={() => setShowSettings(true)} sx={{ color: 'white' }}>
                  <Settings />
                </IconButton>
              </Tooltip>
              
              <Tooltip title="Fullscreen (F)">
                <IconButton onClick={toggleFullscreen} sx={{ color: 'white' }}>
                  <Fullscreen />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Box>
      )}

      {/* Settings Dialog */}
      <Dialog open={showSettings} onClose={() => setShowSettings(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Playback Settings</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Keyboard Shortcuts
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <Typography variant="body2">Space - Play/Pause</Typography>
              <Typography variant="body2">F - Fullscreen</Typography>
              <Typography variant="body2">M - Mute</Typography>
              <Typography variant="body2">← → - Skip 5s</Typography>
              <Typography variant="body2">↑ ↓ - Volume</Typography>
              <Typography variant="body2">1-4 - Speed</Typography>
            </Box>
          </Box>
          
          {recordingInfo && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>
                Recording Information
              </Typography>
              <Typography variant="body2">
                Camera: {recordingInfo.cameraId?.name}
              </Typography>
              <Typography variant="body2">
                Start Time: {new Date(recordingInfo.startTime).toLocaleString()}
              </Typography>
              <Typography variant="body2">
                Duration: {formatTime(recordingInfo.duration)}
              </Typography>
              <Typography variant="body2">
                Size: {recordingInfo.getSizeString?.() || 'Unknown'}
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowSettings(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default EnhancedPlaybackPlayer; 