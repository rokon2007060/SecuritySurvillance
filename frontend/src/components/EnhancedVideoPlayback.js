import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  IconButton,
  Slider,
  Typography,
  Paper,
  Button,
  Chip,
  Grid,
  Card,
  CardContent,
  CardActions,
  Alert,
  LinearProgress
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Stop as StopIcon,
  FastForward as FastForwardIcon,
  FastRewind as FastRewindIcon,
  VolumeUp as VolumeIcon,
  VolumeOff as VolumeOffIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  Refresh as RefreshIcon,
  Storage as StorageIcon
} from '@mui/icons-material';
import axios from 'axios';

const EnhancedVideoPlayback = ({ cameraId, onClose }) => {
  const [recordings, setRecordings] = useState([]);
  const [selectedRecording, setSelectedRecording] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [buffering, setBuffering] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [continuousMode, setContinuousMode] = useState(true);

  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const progressIntervalRef = useRef(null);
  const currentVideoIndex = useRef(0);
  const videoQueue = useRef([]);

  // Local Storage Management
  const getCachedVideo = (recordingId) => {
    const cached = localStorage.getItem(`video_${recordingId}`);
    return cached ? JSON.parse(cached) : null;
  };

  const setCachedVideo = (recordingId, videoData) => {
    try {
      localStorage.setItem(`video_${recordingId}`, JSON.stringify(videoData));
    } catch (error) {
      console.error('Failed to cache video:', error);
    }
  };

  const clearVideoCache = () => {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('video_')) {
        localStorage.removeItem(key);
      }
    });
  };

  const downloadVideo = async (recording) => {
    try {
      setDownloading(true);
      setDownloadProgress(0);
      
      const response = await axios.get(
        `http://localhost:5000/api/recordings/test/stream/${recording._id}`,
        {
          responseType: 'blob',
          onDownloadProgress: (progressEvent) => {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setDownloadProgress(progress);
          }
        }
      );

      const videoBlob = new Blob([response.data], { type: 'video/mp4' });
      const videoUrl = URL.createObjectURL(videoBlob);
      
      const videoData = {
        url: videoUrl,
        blob: videoBlob,
        recordingId: recording._id,
        timestamp: Date.now()
      };

      setCachedVideo(recording._id, videoData);
      console.log(`✅ Downloaded and cached video: ${recording.filename}`);
      
      return videoData;
    } catch (error) {
      console.error('Error downloading video:', error);
      throw error;
    } finally {
      setDownloading(false);
      setDownloadProgress(0);
    }
  };

  // Continuous Playback Management
  const setupContinuousPlayback = async () => {
    if (!recordings.length) return;

    try {
      setLoading(true);
      videoQueue.current = [];
      
      for (let i = 0; i < recordings.length; i++) {
        const recording = recordings[i];
        let videoData = getCachedVideo(recording._id);
        
        if (!videoData) {
          console.log(`📥 Downloading video ${i + 1}/${recordings.length}: ${recording.filename}`);
          videoData = await downloadVideo(recording);
        }
        
        videoQueue.current.push({
          recording,
          videoData,
          index: i
        });
      }
      
      console.log(`✅ Continuous playback setup complete: ${videoQueue.current.length} videos`);
      
      if (videoQueue.current.length > 0) {
        loadVideoFromQueue(0);
      }
      
    } catch (error) {
      console.error('Error setting up continuous playback:', error);
      setError('Failed to setup continuous playback: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadVideoFromQueue = (index) => {
    if (index >= videoQueue.current.length) {
      console.log('🎬 Reached end of video queue');
      return;
    }

    const queueItem = videoQueue.current[index];
    currentVideoIndex.current = index;
    
    setSelectedRecording(queueItem.recording);
    setIsPlaying(false);
    setCurrentTime(0);
    
    if (videoRef.current) {
      videoRef.current.src = queueItem.videoData.url;
      videoRef.current.load();
      console.log(`🎬 Loading video ${index + 1}/${videoQueue.current.length}: ${queueItem.recording.filename}`);
    }
  };

  const playNextVideo = () => {
    const nextIndex = currentVideoIndex.current + 1;
    if (nextIndex < videoQueue.current.length) {
      loadVideoFromQueue(nextIndex);
    } else if (continuousMode) {
      loadVideoFromQueue(0);
    }
  };

  // Fetch recordings
  const fetchRecordings = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await axios.get(`http://localhost:5000/api/recordings/test/recordings/${cameraId}`);
      
      if (response.data.success) {
        const sortedRecordings = response.data.data.sort((a, b) => 
          new Date(a.startTime) - new Date(b.startTime)
        );
        setRecordings(sortedRecordings);
        
        if (sortedRecordings.length > 0) {
          setSelectedRecording(sortedRecordings[0]);
          await setupContinuousPlayback();
        }
        console.log('✅ Fetched recordings:', response.data.data.length);
      } else {
        setError('Failed to load recordings: ' + (response.data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error fetching recordings:', error);
      setError('Failed to load recordings: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  // Video event handlers
  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handlePlay = () => {
    if (videoRef.current) {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handlePause = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      setIsPlaying(false);
      setCurrentTime(0);
    }
  };

  const handleSeek = (event, newValue) => {
    if (videoRef.current) {
      videoRef.current.currentTime = newValue;
      setCurrentTime(newValue);
    }
  };

  const handleVolumeChange = (event, newValue) => {
    if (videoRef.current) {
      videoRef.current.volume = newValue;
      setVolume(newValue);
      setIsMuted(newValue === 0);
    }
  };

  const handleMuteToggle = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handlePlaybackRateChange = (newRate) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = newRate;
      setPlaybackRate(newRate);
    }
  };

  const handleSkip = (seconds) => {
    if (videoRef.current) {
      const newTime = Math.max(0, Math.min(videoRef.current.currentTime + seconds, videoRef.current.duration));
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const handleFullscreenToggle = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleVideoEnded = () => {
    if (continuousMode && videoQueue.current.length > 0) {
      setTimeout(() => {
        playNextVideo();
        if (isPlaying) {
          handlePlay();
        }
      }, 100);
    }
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Progress tracking
  useEffect(() => {
    if (isPlaying) {
      progressIntervalRef.current = setInterval(() => {
        if (videoRef.current) {
          setCurrentTime(videoRef.current.currentTime);
        }
      }, 100);
    } else {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    }

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [isPlaying]);

  // Load recordings on mount
  useEffect(() => {
    fetchRecordings();
  }, [cameraId]);

  return (
    <Box sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Video Container */}
      <Box
        ref={containerRef}
        sx={{
          position: 'relative',
          width: '100%',
          height: '70vh',
          backgroundColor: '#000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {selectedRecording ? (
          <video
            ref={videoRef}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain'
            }}
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onWaiting={() => setBuffering(true)}
            onCanPlay={() => setBuffering(false)}
            onEnded={handleVideoEnded}
            onError={(e) => {
              console.error('Video error:', e);
              setError('Video playback error: ' + (videoRef.current?.error?.message || 'Unknown error'));
            }}
            controls={false}
          />
        ) : (
          <Typography variant="h6" color="white">
            No recording selected
          </Typography>
        )}

        {/* Download Progress */}
        {downloading && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 3,
              backgroundColor: 'rgba(0,0,0,0.8)',
              padding: 2,
              borderRadius: 2
            }}
          >
            <Typography variant="h6" color="white" gutterBottom>
              Downloading Video...
            </Typography>
            <LinearProgress 
              variant="determinate" 
              value={downloadProgress} 
              sx={{ width: 200, mb: 1 }}
            />
            <Typography variant="body2" color="white">
              {downloadProgress}%
            </Typography>
          </Box>
        )}

        {/* Buffering indicator */}
        {buffering && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 2
            }}
          >
            <RefreshIcon sx={{ animation: 'spin 1s linear infinite', color: 'white', fontSize: 40 }} />
          </Box>
        )}

        {/* Error message */}
        {error && (
          <Alert
            severity="error"
            sx={{
              position: 'absolute',
              top: 10,
              left: 10,
              right: 10,
              zIndex: 3
            }}
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        {/* Video Controls Overlay */}
        <Box
          sx={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            background: 'linear-gradient(transparent, rgba(0,0,0,0.7))',
            padding: 2,
            opacity: 0,
            transition: 'opacity 0.3s',
            '&:hover': { opacity: 1 }
          }}
        >
          {/* Progress Bar */}
          <Slider
            value={currentTime}
            max={duration}
            onChange={handleSeek}
            sx={{
              color: 'primary.main',
              '& .MuiSlider-thumb': {
                width: 12,
                height: 12
              }
            }}
          />

          {/* Control Buttons */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {/* Play/Pause */}
              <IconButton onClick={isPlaying ? handlePause : handlePlay} color="white">
                {isPlaying ? <PauseIcon /> : <PlayIcon />}
              </IconButton>

              {/* Stop */}
              <IconButton onClick={handleStop} color="white">
                <StopIcon />
              </IconButton>

              {/* Skip buttons */}
              <IconButton onClick={() => handleSkip(-10)} color="white" size="small">
                <FastRewindIcon />
              </IconButton>
              <IconButton onClick={() => handleSkip(10)} color="white" size="small">
                <FastForwardIcon />
              </IconButton>

              {/* Volume */}
              <Box sx={{ display: 'flex', alignItems: 'center', width: 100 }}>
                <IconButton onClick={handleMuteToggle} color="white">
                  {isMuted ? <VolumeOffIcon /> : <VolumeIcon />}
                </IconButton>
                <Slider
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  sx={{ color: 'white' }}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {/* Time display */}
              <Typography variant="body2" color="white">
                {formatTime(currentTime)} / {formatTime(duration)}
              </Typography>

              {/* Continuous mode indicator */}
              {continuousMode && (
                <Chip
                  icon={<StorageIcon />}
                  label="Continuous"
                  size="small"
                  color="primary"
                  sx={{ color: 'white', backgroundColor: 'rgba(255,255,255,0.2)' }}
                />
              )}

              {/* Playback speed */}
              <Chip
                label={`${playbackRate}x`}
                size="small"
                onClick={() => handlePlaybackRateChange(playbackRate === 1 ? 2 : 1)}
                sx={{ color: 'white', backgroundColor: 'rgba(255,255,255,0.2)' }}
              />

              {/* Fullscreen */}
              <IconButton onClick={handleFullscreenToggle} color="white">
                {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </IconButton>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Recordings List */}
      <Paper sx={{ flex: 1, overflow: 'auto', p: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Recordings</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              startIcon={<StorageIcon />}
              onClick={clearVideoCache}
              size="small"
              variant="outlined"
            >
              Clear Cache
            </Button>
            <Button
              startIcon={<RefreshIcon />}
              onClick={fetchRecordings}
              disabled={loading}
            >
              Refresh
            </Button>
          </Box>
        </Box>

        {loading ? (
          <Typography>Loading recordings...</Typography>
        ) : recordings.length === 0 ? (
          <Typography color="textSecondary">No recordings available</Typography>
        ) : (
          <Grid container spacing={2}>
            {recordings.map((recording, index) => (
              <Grid item xs={12} sm={6} md={4} key={recording._id}>
                <Card
                  sx={{
                    cursor: 'pointer',
                    border: selectedRecording?._id === recording._id ? 2 : 1,
                    borderColor: selectedRecording?._id === recording._id ? 'primary.main' : 'divider'
                  }}
                >
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      {new Date(recording.startTime).toLocaleString()}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Duration: {Math.floor(recording.duration / 60)}:{(recording.duration % 60).toString().padStart(2, '0')}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Size: {Math.round(recording.fileSize / 1024)} KB
                    </Typography>
                    {getCachedVideo(recording._id) && (
                      <Chip
                        icon={<StorageIcon />}
                        label="Cached"
                        size="small"
                        color="success"
                        sx={{ mt: 1 }}
                      />
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Paper>

      {/* CSS for spinning animation */}
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}
      </style>
    </Box>
  );
};

export default EnhancedVideoPlayback; 