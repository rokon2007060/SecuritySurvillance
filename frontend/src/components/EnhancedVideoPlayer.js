import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress, Alert, Badge } from '@mui/material';
import WarningIcon from '@mui/icons-material/Warning';
import flvjs from 'flv.js';

const EnhancedVideoPlayer = ({ 
  cameraId, 
  type, 
  anomalyData = null, 
  showControls = true,
  height = '100%'
}) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const playerRef = useRef(null);
  const containerRef = useRef(null);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomRegion, setZoomRegion] = useState(null);
  
  // Style for the severity indicator
  const getSeverityColor = (level) => {
    switch(level) {
      case 'high': return '#dc3545'; // Red
      case 'medium': return '#ffc107'; // Yellow
      default: return '#28a745'; // Green
    }
  };

  useEffect(() => {
    let player = null;

    const initPlayer = () => {
      if (flvjs.isSupported() && videoRef.current) {
        try {
          // Get video stream from backend
          const wsUrl = `ws://localhost:5000/api/cameras/${cameraId}/stream`;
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
          
          // Get dimensions once video is loaded
          videoRef.current.addEventListener('loadedmetadata', () => {
            if (containerRef.current) {
              setDimensions({
                width: containerRef.current.offsetWidth,
                height: containerRef.current.offsetHeight
              });
            }
          });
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

    // Update dimensions on window resize
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight
        });
      }
    };
    
    window.addEventListener('resize', handleResize);

    return () => {
      // Cleanup function
      window.removeEventListener('resize', handleResize);
      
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
  
  // Handle anomaly data changes and draw bounding boxes
  useEffect(() => {
    if (!anomalyData || !canvasRef.current || !videoRef.current) return;
    
    // If there's an anomaly with bounding box, handle zooming
    if (anomalyData.boundingBox && anomalyData.is_anomaly) {
      const [x1, y1, x2, y2] = anomalyData.boundingBox;
      
      // Set zoom region with some padding
      const padding = 50; // pixels of padding around the detection
      setZoomRegion({
        x: Math.max(0, x1 - padding),
        y: Math.max(0, y1 - padding),
        width: (x2 - x1) + (padding * 2),
        height: (y2 - y1) + (padding * 2)
      });
      
      setZoomActive(true);
    } else {
      setZoomActive(false);
    }
    
    // Draw bounding box on canvas
    const drawBoundingBox = () => {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const video = videoRef.current;
      
      // Clear previous drawings
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // If we have anomaly data with a bounding box
      if (anomalyData && anomalyData.boundingBox && anomalyData.is_anomaly) {
        // Calculate scaling factors if video and canvas dimensions differ
        const scaleX = canvas.width / video.videoWidth;
        const scaleY = canvas.height / video.videoHeight;
        
        // Get bounding box coordinates
        const [x1, y1, x2, y2] = anomalyData.boundingBox;
        
        // Draw rectangle
        ctx.beginPath();
        ctx.lineWidth = 3;
        ctx.strokeStyle = getSeverityColor(anomalyData.severityLevel || 'medium');
        ctx.rect(
          x1 * scaleX, 
          y1 * scaleY, 
          (x2 - x1) * scaleX, 
          (y2 - y1) * scaleY
        );
        ctx.stroke();
        
        // Add label
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(
          x1 * scaleX, 
          y1 * scaleY - 20, 
          (anomalyData.type.length * 8) + 10, 
          20
        );
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.fillText(
          anomalyData.type, 
          (x1 * scaleX) + 5, 
          (y1 * scaleY) - 5
        );
      }
    };
    
    // Draw immediately and then on each animation frame
    drawBoundingBox();
    const interval = setInterval(drawBoundingBox, 100);
    
    return () => clearInterval(interval);
  }, [anomalyData]);
  
  // Apply CSS zoom when zoomActive changes
  useEffect(() => {
    if (!videoRef.current || !zoomRegion) return;
    
    const applyZoom = () => {
      const video = videoRef.current;
      
      if (zoomActive && zoomRegion) {
        // Calculate scale and translate values for CSS transform
        const videoWidth = video.videoWidth || video.clientWidth;
        const videoHeight = video.videoHeight || video.clientHeight;
        
        // Calculate zoom scale (make region fill ~70% of the container)
        const scaleX = (dimensions.width * 0.7) / zoomRegion.width;
        const scaleY = (dimensions.height * 0.7) / zoomRegion.height;
        const scale = Math.min(scaleX, scaleY, 3); // Limit max zoom to 3x
        
        // Calculate center point of region
        const centerX = zoomRegion.x + (zoomRegion.width / 2);
        const centerY = zoomRegion.y + (zoomRegion.height / 2);
        
        // Apply transform with transition
        video.style.transition = 'transform 1s ease-in-out';
        video.style.transformOrigin = 'center';
        video.style.transform = `scale(${scale}) 
          translateX(${-(centerX - (videoWidth/2))/scale}px) 
          translateY(${-(centerY - (videoHeight/2))/scale}px)`;
      } else {
        // Reset transform
        video.style.transition = 'transform 1s ease-in-out';
        video.style.transform = 'scale(1) translateX(0) translateY(0)';
      }
    };
    
    applyZoom();
  }, [zoomActive, zoomRegion, dimensions]);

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
    <Box 
      ref={containerRef}
      sx={{ 
        position: 'relative', 
        width: '100%', 
        height, 
        overflow: 'hidden',
        borderRadius: 1,
        border: anomalyData?.is_anomaly ? `3px solid ${getSeverityColor(anomalyData.severityLevel || 'medium')}` : '1px solid #ccc'
      }}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        style={{ 
          width: '100%', 
          height: '100%', 
          objectFit: 'cover'
        }}
        controls={showControls}
        autoPlay
        muted
      />
      
      {/* Canvas overlay for drawing bounding boxes */}
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none'
        }}
      />
      
      {/* Camera type indicator */}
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
      
      {/* Anomaly indicator */}
      {anomalyData?.is_anomaly && (
        <Badge
          badgeContent={
            <WarningIcon sx={{ color: getSeverityColor(anomalyData.severityLevel || 'medium') }} />
          }
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            '& .MuiBadge-badge': {
              backgroundColor: 'white',
              padding: '4px',
              borderRadius: '50%'
            }
          }}
        >
          <Box sx={{ 
            backgroundColor: 'rgba(0,0,0,0.7)', 
            color: 'white', 
            px: 1, 
            py: 0.5, 
            borderRadius: 1, 
            fontSize: '0.75rem',
            fontWeight: 'bold'
          }}>
            {anomalyData.type} ({(anomalyData.confidence * 100).toFixed(0)}%)
          </Box>
        </Badge>
      )}
      
      {/* Zoom indicator */}
      {zoomActive && (
        <Typography
          variant="caption"
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            color: 'white',
            padding: '2px 8px',
            borderRadius: 1
          }}
        >
          Zoom Active
        </Typography>
      )}
    </Box>
  );
};

export default EnhancedVideoPlayer; 