import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress, Alert, Badge } from '@mui/material';
import WarningIcon from '@mui/icons-material/Warning';

const EnhancedVideoPlayer = ({ 
  cameraId, 
  type, 
  anomalyData = null, 
  showControls = true,
  height = '100%'
}) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomRegion, setZoomRegion] = useState(null);
  const [zoomTransition, setZoomTransition] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;
  
  // Style for the severity indicator
  const getSeverityColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'high': return '#e53e3e'; // Red
      case 'medium': return '#ed8936'; // Amber
      default: return '#38a169'; // Green
    }
  };

  useEffect(() => {
    const initPlayer = () => {
      if (!videoRef.current) return;

      try {
        // FIXED: Use HTTP stream instead of WebSocket for better auto-loading
        const streamUrl = `/api/camera-management/${cameraId}/webcam`;
        
        console.log(`🎥 Initializing enhanced video player for camera ${cameraId} with URL: ${streamUrl}`);
        
        const video = videoRef.current;
        
        // Set video source
        video.src = streamUrl;
        video.preload = 'metadata';
        
        // Enhanced event listeners for better error handling
        const handleLoadedMetadata = () => {
          console.log(`✅ Enhanced video metadata loaded for camera ${cameraId}`);
          setLoading(false);
          setError(null);
          
          // Get dimensions once video is loaded
          if (containerRef.current) {
            setDimensions({
              width: containerRef.current.offsetWidth,
              height: containerRef.current.offsetHeight
            });
          }
        };

        const handleCanPlay = () => {
          console.log(`✅ Enhanced video can play for camera ${cameraId}`);
          setLoading(false);
          setError(null);
        };

        const handleError = (e) => {
          console.error(`❌ Enhanced video error for camera ${cameraId}:`, e);
          setError('Failed to load video stream');
          setLoading(false);
          
          // Retry logic
          if (retryCount < maxRetries) {
            console.log(`🔄 Retrying enhanced video stream for camera ${cameraId} (attempt ${retryCount + 1}/${maxRetries})`);
            setTimeout(() => {
              setRetryCount(prev => prev + 1);
              initPlayer();
            }, 2000);
          }
        };

        const handleStalled = () => {
          console.log(`⚠️ Enhanced video stalled for camera ${cameraId}`);
          setLoading(true);
        };

        const handleWaiting = () => {
          console.log(`⏳ Enhanced video waiting for camera ${cameraId}`);
          setLoading(true);
        };

        const handlePlaying = () => {
          console.log(`▶️ Enhanced video playing for camera ${cameraId}`);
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
          console.error(`❌ Enhanced auto-play failed for camera ${cameraId}:`, err);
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
        console.error(`❌ Error initializing enhanced video player for camera ${cameraId}:`, err);
        setError('Failed to initialize video player');
        setLoading(false);
      }
    };

    // Initialize player
    const cleanup = initPlayer();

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

    // Cleanup on unmount
    return () => {
      window.removeEventListener('resize', handleResize);
      if (cleanup) cleanup();
    };
  }, [cameraId, retryCount]);
  
  // FIXED: Enhanced anomaly data handling with better region calculation
  useEffect(() => {
    if (!anomalyData || !canvasRef.current || !videoRef.current) return;
    
    // If there's an anomaly with bounding box, handle zooming
    if (anomalyData.boundingBox && anomalyData.is_anomaly) {
      const [x1, y1, x2, y2] = anomalyData.boundingBox;
      
      // FIXED: Better region calculation with validation
      const width = Math.abs(x2 - x1);
      const height = Math.abs(y2 - y1);
      
      // Only proceed if the region is significant
      if (width > 10 && height > 10) {
        // Calculate zoom region with adaptive padding based on region size
        const basePadding = 20;
        const adaptivePadding = Math.min(basePadding, Math.min(width, height) * 0.2);
        
        const regionWithPadding = {
          x: Math.max(0, Math.min(x1, x2) - adaptivePadding),
          y: Math.max(0, Math.min(y1, y2) - adaptivePadding),
          width: width + (adaptivePadding * 2),
          height: height + (adaptivePadding * 2)
        };
        
        // Ensure region doesn't exceed video bounds
        const video = videoRef.current;
        if (video && video.videoWidth > 0 && video.videoHeight > 0) {
          regionWithPadding.x = Math.max(0, Math.min(regionWithPadding.x, video.videoWidth - regionWithPadding.width));
          regionWithPadding.y = Math.max(0, Math.min(regionWithPadding.y, video.videoHeight - regionWithPadding.height));
          regionWithPadding.width = Math.min(regionWithPadding.width, video.videoWidth - regionWithPadding.x);
          regionWithPadding.height = Math.min(regionWithPadding.height, video.videoHeight - regionWithPadding.y);
        }
        
        setZoomRegion(regionWithPadding);
        setZoomTransition(true);
        setZoomActive(true);
        
        // Reset transition state after animation
        setTimeout(() => setZoomTransition(false), 500);
      }
    } else {
      // Gradually zoom out when no anomaly
      if (zoomActive) {
        setZoomTransition(true);
        setTimeout(() => {
          setZoomActive(false);
          setZoomRegion(null);
          setZoomTransition(false);
        }, 300);
      }
    }
    
    // Draw bounding box on canvas
    const drawBoundingBox = () => {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const video = videoRef.current;
      
      if (!canvas || !ctx || !video) return;
      
      // Clear previous drawings
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // If we have anomaly data with a bounding box
      if (anomalyData && anomalyData.boundingBox && anomalyData.is_anomaly) {
        // Calculate scaling factors if video and canvas dimensions differ
        const scaleX = canvas.width / (video.videoWidth || canvas.width);
        const scaleY = canvas.height / (video.videoHeight || canvas.height);
        
        // Get bounding box coordinates
        const [x1, y1, x2, y2] = anomalyData.boundingBox;
        
        // FIXED: Better bounding box drawing with proper coordinates
        const rectX = Math.min(x1, x2) * scaleX;
        const rectY = Math.min(y1, y2) * scaleY;
        const rectWidth = Math.abs(x2 - x1) * scaleX;
        const rectHeight = Math.abs(y2 - y1) * scaleY;
        
        // Draw rectangle with glow effect
        ctx.beginPath();
        ctx.lineWidth = 3;
        ctx.strokeStyle = getSeverityColor(anomalyData.severityLevel || 'medium');
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 10;
        ctx.rect(rectX, rectY, rectWidth, rectHeight);
        ctx.stroke();
        
        // Reset shadow for text
        ctx.shadowBlur = 0;
        
        // Add label with better positioning
        const labelText = anomalyData.type || 'Anomaly';
        const labelWidth = labelText.length * 8 + 10;
        const labelHeight = 20;
        
        // Position label above or below the box depending on space
        const labelY = rectY > labelHeight + 5 ? rectY - 5 : rectY + rectHeight + labelHeight;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(rectX, labelY - labelHeight, labelWidth, labelHeight);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(labelText, rectX + 5, labelY - 5);
        
        // Add confidence score if available
        if (anomalyData.confidence) {
          const confidenceText = `${(anomalyData.confidence * 100).toFixed(1)}%`;
          ctx.font = '12px Arial';
          ctx.fillText(confidenceText, rectX + 5, labelY - 20);
        }
      }
    };
    
    // Draw immediately and then on each animation frame
    drawBoundingBox();
    const interval = setInterval(drawBoundingBox, 100);
    
    return () => clearInterval(interval);
  }, [anomalyData, zoomActive]);
  
  // FIXED: Enhanced CSS zoom application with smooth transitions
  useEffect(() => {
    if (!videoRef.current || !zoomRegion) return;
    
    const applyZoom = () => {
      const video = videoRef.current;
      const container = containerRef.current;
      
      if (!video || !container) return;
      
      if (zoomActive && zoomRegion) {
        // Calculate scale and translate values for CSS transform
        const videoWidth = video.videoWidth || video.clientWidth;
        const videoHeight = video.videoHeight || video.clientHeight;
        
        if (videoWidth === 0 || videoHeight === 0) return;
        
        // FIXED: Improved zoom calculation for better fit
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;
        
        // Calculate zoom scale to make region fill most of the container
        const scaleX = (containerWidth * 0.8) / zoomRegion.width;
        const scaleY = (containerHeight * 0.8) / zoomRegion.height;
        const scale = Math.min(scaleX, scaleY, 3); // Cap maximum zoom
        
        // Calculate center point of region in video coordinates
        const regionCenterX = zoomRegion.x + (zoomRegion.width / 2);
        const regionCenterY = zoomRegion.y + (zoomRegion.height / 2);
        
        // Convert to container coordinates
        const centerX = (regionCenterX / videoWidth) * containerWidth;
        const centerY = (regionCenterY / videoHeight) * containerHeight;
        
        // Calculate translation to center the region
        const translateX = (containerWidth / 2 - centerX) * scale + (containerWidth / 2 - containerWidth * scale / 2);
        const translateY = (containerHeight / 2 - centerY) * scale + (containerHeight / 2 - containerHeight * scale / 2);
        
        // Apply transform with smooth transition
        video.style.transition = zoomTransition ? 'transform 0.5s ease-in-out' : 'none';
        video.style.transform = `scale(${scale}) translate(${translateX / scale}px, ${translateY / scale}px)`;
        video.style.transformOrigin = 'top left';
      } else {
        // Reset zoom with smooth transition
        video.style.transition = zoomTransition ? 'transform 0.3s ease-out' : 'none';
        video.style.transform = 'none';
        video.style.transformOrigin = 'center';
      }
    };
    
    applyZoom();
    
    // Re-apply on resize
    const handleResize = () => {
      if (zoomActive) {
        applyZoom();
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
    
  }, [zoomActive, zoomRegion, dimensions, zoomTransition]);

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100%',
        backgroundColor: '#000'
      }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100%',
        backgroundColor: '#000',
        color: 'white'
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
        width: '100%',
        height,
        backgroundColor: '#000',
        overflow: 'hidden', // FIXED: Ensure zoomed content doesn't overflow
        borderRadius: 1
      }}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          // FIXED: Better z-index management
          position: 'relative',
          zIndex: 1
        }}
        autoPlay
        playsInline
        muted
      />
      
      {/* Canvas overlay for bounding boxes */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 2
        }}
        width={dimensions.width}
        height={dimensions.height}
      />
      
      {/* FIXED: Enhanced zoom indicator */}
      {zoomActive && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          backgroundColor: 'rgba(237, 137, 54, 0.9)',
          color: 'white',
          padding: '4px 8px',
          borderRadius: 1,
          fontSize: '0.75rem',
          fontWeight: 'bold',
          zIndex: 3,
          animation: zoomTransition ? 'pulse 0.5s ease-in-out' : 'none',
          '@keyframes pulse': {
            '0%': { transform: 'scale(1)' },
            '50%': { transform: 'scale(1.1)' },
            '100%': { transform: 'scale(1)' }
          }
        }}>
          🔍 AUTO-ZOOM
        </Box>
      )}
      
      {/* Anomaly severity indicator */}
      {anomalyData && anomalyData.is_anomaly && (
        <Badge
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            zIndex: 3
          }}
          badgeContent={
            <Box sx={{ 
              display: 'flex', 
              alignItems: 'center',
              backgroundColor: getSeverityColor(anomalyData.severityLevel),
              px: 1,
              py: 0.5,
              borderRadius: 1
            }}>
              <WarningIcon sx={{ fontSize: 16, mr: 0.5 }} />
              <Typography variant="caption" sx={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
                {anomalyData.severityLevel || 'Alert'}
              </Typography>
            </Box>
          }
        />
      )}
    </Box>
  );
};

export default EnhancedVideoPlayer; 