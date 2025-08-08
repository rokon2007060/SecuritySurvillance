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
  DialogActions,
  Grid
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
  Info,
  Refresh,
  HealthAndSafety,
  Close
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
 * - Enhanced continuous recording support
 * - Integrity checks and health monitoring
 */
const EnhancedPlaybackPlayer = ({ 
  recordingId, 
  cameraId, 
  width = '100%', 
  height = '70vh',
  autoPlay = false,
  showControls = true,
  enableKeyboardShortcuts = true,
  isContinuous = false, // Enhanced continuous playback support
  enableHealthMonitoring = true // NEW: Health monitoring for continuous recordings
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
  const [healthStatus, setHealthStatus] = useState(null); // NEW: Health status for continuous recordings
  const [integrityStatus, setIntegrityStatus] = useState('unknown'); // NEW: File integrity status
  const [showHealthDialog, setShowHealthDialog] = useState(false); // NEW: Health dialog
  const [healthCheckInterval, setHealthCheckInterval] = useState(null); // NEW: Health check interval

  // Load recording information
  useEffect(() => {
      loadRecordingInfo();
    setupVideo();

    // Cleanup function
    return () => {
      stopHealthMonitoring();
    };
  }, [cameraId, recordingId, isContinuous]);

  // Set up video element
  useEffect(() => {
    if (videoRef.current && (recordingId || (isContinuous && cameraId))) {
      setupVideo().catch(error => {
        console.error('Error setting up video:', error);
        setError('Failed to initialize video player');
        setLoading(false);
      });
    }
  }, [recordingId, cameraId, isContinuous]);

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
      if (isContinuous) {
        await loadContinuousRecordingInfo();
      } else {
      const response = await axios.get(`/api/recordings/${recordingId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setRecordingInfo(response.data.data);
        }
      }
    } catch (error) {
      console.error('Error loading recording information:', error);
      setError('Failed to load recording information');
    }
  };

  // NEW: Enhanced continuous recording info loading
  const loadContinuousRecordingInfo = async () => {
    try {
      const response = await axios.get(`/api/recordings/camera/${cameraId}/continuous/info`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setRecordingInfo(response.data.data);
        setIntegrityStatus(response.data.data.recording.integrityStatus);
      }
    } catch (error) {
      console.error('Error loading continuous recording info:', error);
      setError('Failed to load continuous recording information');
    }
  };

  // NEW: Load health status for continuous recordings
  const loadHealthStatus = async () => {
    if (!isContinuous || !enableHealthMonitoring) return;
    
    try {
      const response = await axios.get(`/api/recordings/camera/${cameraId}/continuous/health`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setHealthStatus(response.data.data);
      }
    } catch (error) {
      console.error('Error loading health status:', error);
    }
  };

  // NEW: Start health monitoring for continuous recordings
  const startHealthMonitoring = () => {
    if (!isContinuous || !enableHealthMonitoring) return;
    
    // Load initial health status
    loadHealthStatus();
    
    // Set up periodic health checks
    const interval = setInterval(loadHealthStatus, 30000); // Check every 30 seconds
    setHealthCheckInterval(interval);
  };

  // NEW: Stop health monitoring
  const stopHealthMonitoring = () => {
    if (healthCheckInterval) {
      clearInterval(healthCheckInterval);
      setHealthCheckInterval(null);
    }
  };

  const setupVideo = async () => {
    const video = videoRef.current;
    if (!video) return;

    // NEW: Enhanced video source selection with integrity checks
    if (isContinuous) {
      try {
        // Get temporary token for video streaming
        const tokenResponse = await axios.get(`/api/recordings/camera/${cameraId}/continuous/token`);

        if (tokenResponse.data.success) {
          const { streamUrl } = tokenResponse.data.data;
          video.src = streamUrl;
          console.log('✅ Using token-based continuous recording URL:', streamUrl);
        } else {
          throw new Error('Failed to get streaming token');
        }
      } catch (error) {
        console.error('❌ Error getting streaming token:', error);
        setError('Failed to get video stream access');
        setLoading(false);
        return;
      }
    } else {
      video.src = `/api/recordings/camera/${cameraId}/stream/${recordingId}`;
    }
    
    video.preload = 'metadata';

    // Enhanced event listeners with better error handling
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('waiting', () => setBuffering(true));
    video.addEventListener('playing', () => setBuffering(false));
    video.addEventListener('error', handleError);
    video.addEventListener('stalled', handleStalled); // NEW: Handle stalled video
    video.addEventListener('suspend', handleSuspend); // NEW: Handle suspended video

    if (autoPlay) {
      video.play().catch(console.error);
    }

    setLoading(false);
  };

  // NEW: Handle stalled video
  const handleStalled = () => {
    console.log('Video playback stalled');
    setBuffering(true);
    
    // For continuous recordings, try to reload
    if (isContinuous) {
      setTimeout(() => {
        const video = videoRef.current;
        if (video && video.readyState === 0) {
          console.log('Attempting to reload continuous recording');
          setupVideo();
        }
      }, 2000);
    }
  };

  // NEW: Handle suspended video
  const handleSuspend = () => {
    console.log('Video playback suspended');
    setBuffering(true);
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (video) {
      setDuration(video.duration);
      setLoading(false);
      
      // NEW: For continuous recordings, start health monitoring
      if (isContinuous && enableHealthMonitoring) {
        startHealthMonitoring();
      }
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
    
    // NEW: For continuous recordings, don't end - restart
    if (isContinuous) {
      console.log('Continuous recording ended, restarting...');
      setTimeout(() => {
        setupVideo();
      }, 1000);
    }
  };

  const handleError = (e) => {
    console.error('Video error:', e);
    const video = videoRef.current;
    
    if (video) {
      console.error('Video error details:', {
        error: video.error,
        networkState: video.networkState,
        readyState: video.readyState
      });
    }
    
    setError('Failed to load video');
    setLoading(false);
    
    // NEW: For continuous recordings, try to recover
    if (isContinuous) {
      console.log('Attempting to recover continuous recording...');
      setTimeout(() => {
        setupVideo();
      }, 3000);
    }
  };

  // NEW: Restart continuous recording
  const restartContinuousRecording = async () => {
    if (!isContinuous) return;
    
    try {
      // Get new token and reload video
      const tokenResponse = await axios.get(`/api/recordings/camera/${cameraId}/continuous/token`);

      if (tokenResponse.data.success) {
        const { streamUrl } = tokenResponse.data.data;
        const video = videoRef.current;
        if (video) {
          video.src = streamUrl;
          console.log('✅ Continuous recording restarted with new token');
        }
      } else {
        setError('Failed to restart continuous recording');
      }
    } catch (error) {
      console.error('Error restarting continuous recording:', error);
      setError('Failed to restart continuous recording');
    }
  };

  // NEW: Get health status color
  const getHealthStatusColor = () => {
    if (!healthStatus) return 'default';
    
    switch (healthStatus.health.status) {
      case 'excellent':
        return 'success';
      case 'good':
        return 'info';
      case 'fair':
        return 'warning';
      case 'poor':
        return 'error';
      default:
        return 'default';
    }
  };

  // NEW: Get integrity status color
  const getIntegrityStatusColor = () => {
    switch (integrityStatus) {
      case 'valid':
        return 'success';
      case 'corrupted':
        return 'error';
      case 'missing':
        return 'warning';
      default:
        return 'default';
    }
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
      let response;
      if (isContinuous) {
        response = await axios.get(`/api/recordings/camera/${cameraId}/continuous`, {
          headers: { 'x-auth-token': localStorage.getItem('token') },
          responseType: 'blob'
        });
      } else {
        response = await axios.get(`/api/recordings/camera/${cameraId}/stream/${recordingId}`, {
          headers: { 'x-auth-token': localStorage.getItem('token') },
          responseType: 'blob'
        });
      }

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', isContinuous ? 
        `continuous_recording_${cameraId}.mp4` : 
        `recording_${recordingId}.mp4`
      );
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
      {/* NEW: Health status indicator for continuous recordings */}
      {isContinuous && healthStatus && (
        <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1000 }}>
          <Chip
            label={`Health: ${healthStatus.health.status} (${healthStatus.health.score}%)`}
            color={getHealthStatusColor()}
            size="small"
            onClick={() => setShowHealthDialog(true)}
            sx={{ cursor: 'pointer' }}
          />
        </Box>
      )}

      {/* NEW: Integrity status indicator */}
      {isContinuous && integrityStatus !== 'unknown' && (
        <Box sx={{ position: 'absolute', top: 8, left: 8, zIndex: 1000 }}>
          <Chip
            label={`Integrity: ${integrityStatus}`}
            color={getIntegrityStatusColor()}
            size="small"
          />
        </Box>
      )}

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

      {/* NEW: Continuous recording controls */}
      {isContinuous && (
        <Box sx={{ position: 'absolute', bottom: 60, right: 8, zIndex: 1000 }}>
          <ButtonGroup size="small" orientation="vertical">
            <Tooltip title="Restart Continuous Recording">
              <IconButton
                onClick={restartContinuousRecording}
                sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: 'white' }}
              >
                <Refresh />
              </IconButton>
            </Tooltip>
            <Tooltip title="Health Status">
              <IconButton
                onClick={() => setShowHealthDialog(true)}
                sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: 'white' }}
              >
                <HealthAndSafety />
              </IconButton>
            </Tooltip>
          </ButtonGroup>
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

      {/* NEW: Health Dialog */}
      <Dialog
        open={showHealthDialog}
        onClose={() => setShowHealthDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              Continuous Recording Health Status
            </Typography>
            <IconButton onClick={() => setShowHealthDialog(false)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {healthStatus && (
            <Box>
              <Typography variant="h6" gutterBottom>
                Camera: {healthStatus.camera.name}
              </Typography>
              
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle1" gutterBottom>
                  Health Score: {healthStatus.health.score}% ({healthStatus.health.status})
                </Typography>
                
                {healthStatus.health.issues.length > 0 && (
                  <Alert severity="warning" sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Issues Detected:
                    </Typography>
                    <ul>
                      {healthStatus.health.issues.map((issue, index) => (
                        <li key={index}>{issue}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
              </Box>
              
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Recording Status</Typography>
                  <Chip
                    label={healthStatus.recording.isCurrentlyRecording ? 'Recording' : 'Not Recording'}
                    color={healthStatus.recording.isCurrentlyRecording ? 'success' : 'error'}
                    size="small"
                  />
                </Grid>
                
                <Grid item xs={6}>
                  <Typography variant="subtitle2">File Status</Typography>
                  <Chip
                    label={healthStatus.file.exists ? 'Exists' : 'Missing'}
                    color={healthStatus.file.exists ? 'success' : 'error'}
                    size="small"
                  />
                </Grid>
                
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Offline Status</Typography>
                  <Chip
                    label={healthStatus.offline.isCurrentlyOffline ? 'Offline' : 'Online'}
                    color={healthStatus.offline.isCurrentlyOffline ? 'error' : 'success'}
                    size="small"
                  />
                </Grid>
                
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Offline Periods</Typography>
                  <Chip
                    label={`${healthStatus.offline.periodCount} periods`}
                    color={healthStatus.offline.periodCount > 0 ? 'warning' : 'success'}
                    size="small"
                  />
                </Grid>
              </Grid>
              
              {healthStatus.recording.session && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Session Details:
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Stream Type: {healthStatus.recording.session.streamType}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Fallback Used: {healthStatus.recording.session.fallbackUsed ? 'Yes' : 'No'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Last Health Check: {new Date(healthStatus.recording.session.lastHealthCheck).toLocaleString()}
                  </Typography>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHealthDialog(false)}>
            Close
          </Button>
          {isContinuous && (
            <Button onClick={restartContinuousRecording} color="primary">
              Restart Recording
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default EnhancedPlaybackPlayer; 