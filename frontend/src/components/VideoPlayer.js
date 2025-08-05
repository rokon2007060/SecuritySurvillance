import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress, Alert } from '@mui/material';
import flvjs from 'flv.js';

const VideoPlayer = ({ cameraId, type }) => {
  const videoRef = useRef(null);
  const playerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let player = null;

    const initPlayer = () => {
      if (flvjs.isSupported() && videoRef.current) {
        try {
          const wsUrl = `ws://localhost:5000/api/camera-management/${cameraId}/stream`;
          player = flvjs.createPlayer({
            type: 'flv',
            url: wsUrl,
            isLive: true,
            hasAudio: false
          });
          
          player.attachMediaElement(videoRef.current);
          player.load();
          player.play().catch(err => {
            console.error('Error playing video:', err);
            setError('Failed to play video stream');
          });
          
          playerRef.current = player;
          setLoading(false);
        } catch (err) {
          console.error('Error creating player:', err);
          setError('Failed to initialize video player');
          setLoading(false);
        }
      } else {
        setError('FLV.js is not supported in this browser');
        setLoading(false);
      }
    };

    initPlayer();

    return () => {
      // Cleanup function
      if (player) {
        try {
          player.pause();
          player.unload();
          player.detachMediaElement();
          player.destroy();
          player = null;
          playerRef.current = null;
        } catch (err) {
          console.error('Error during player cleanup:', err);
        }
      }
    };
  }, [cameraId]);

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={2}>
        <Alert severity="error">{error}</Alert>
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
        {type === 'webcam' ? 'Webcam' : 'IP Camera'}
      </Typography>
    </Box>
  );
};

export default VideoPlayer; 