import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress, Alert } from '@mui/material';

const VideoPlayer = ({ cameraId, type }) => {
  const videoRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;

  useEffect(() => {
    const initPlayer = () => {
      if (!videoRef.current) return;

      try {
        // FIXED: Use HTTP stream instead of WebSocket for better auto-loading
        const streamUrl = `/api/camera-management/${cameraId}/webcam`;
        
        console.log(`🎥 Initializing video player for camera ${cameraId} with URL: ${streamUrl}`);
        
        const video = videoRef.current;
        
        // Set video source
        video.src = streamUrl;
        video.preload = 'metadata';
        
        // Enhanced event listeners for better error handling
        const handleLoadedMetadata = () => {
          console.log(`✅ Video metadata loaded for camera ${cameraId}`);
          setLoading(false);
          setError(null);
        };

        const handleCanPlay = () => {
          console.log(`✅ Video can play for camera ${cameraId}`);
          setLoading(false);
          setError(null);
        };

        const handleError = (e) => {
          console.error(`❌ Video error for camera ${cameraId}:`, e);
          setError('Failed to load video stream');
          setLoading(false);
          
          // Retry logic
          if (retryCount < maxRetries) {
            console.log(`🔄 Retrying video stream for camera ${cameraId} (attempt ${retryCount + 1}/${maxRetries})`);
            setTimeout(() => {
              setRetryCount(prev => prev + 1);
              initPlayer();
            }, 2000);
          }
        };

        const handleStalled = () => {
          console.log(`⚠️ Video stalled for camera ${cameraId}`);
          setLoading(true);
        };

        const handleWaiting = () => {
          console.log(`⏳ Video waiting for camera ${cameraId}`);
          setLoading(true);
        };

        const handlePlaying = () => {
          console.log(`▶️ Video playing for camera ${cameraId}`);
          setLoading(false);
          setError(null);
        };

        // Add event listeners
        video.addEventListener('loadedmetadata', handleLoadedMetadata);
        video.addEventListener('canplay', handleCanPlay);
        video.addEventListener('error', handleError);
        video.addEventListener('stalled', handleStalled);
        video.addEventListener('waiting', handleWaiting);
        video.addEventListener('playing', handlePlaying);

        // Auto-play the video
        video.play().catch(err => {
          console.error(`❌ Auto-play failed for camera ${cameraId}:`, err);
          // Don't set error for autoplay failure, just log it
        });

        // Cleanup function
        return () => {
          video.removeEventListener('loadedmetadata', handleLoadedMetadata);
          video.removeEventListener('canplay', handleCanPlay);
          video.removeEventListener('error', handleError);
          video.removeEventListener('stalled', handleStalled);
          video.removeEventListener('waiting', handleWaiting);
          video.removeEventListener('playing', handlePlaying);
        };

      } catch (err) {
        console.error(`❌ Error initializing video player for camera ${cameraId}:`, err);
        setError('Failed to initialize video player');
        setLoading(false);
      }
    };

    // Initialize player
    const cleanup = initPlayer();

    // Cleanup on unmount
    return () => {
      if (cleanup) cleanup();
    };
  }, [cameraId, retryCount]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
        <Typography variant="body2" sx={{ ml: 1 }}>
          Loading camera stream...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={2}>
        <Alert severity="error">
          {error}
          {retryCount < maxRetries && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              Retrying... ({retryCount}/{maxRetries})
            </Typography>
          )}
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
      <video
        ref={videoRef}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        controls
        autoPlay
        muted
        playsInline
      />
      <Typography
        variant="caption"
        sx={{
          position: 'absolute',
          bottom: 8,
          left: 8,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          color: 'white',
          padding: '2px 8px',
          borderRadius: 1
        }}
      >
        Camera {cameraId}
      </Typography>
    </Box>
  );
};

export default VideoPlayer; 