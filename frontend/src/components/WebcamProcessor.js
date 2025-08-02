import React, { useEffect, useRef, useState, useCallback, useMemo, useReducer } from 'react';
import { 
  Box, Typography, IconButton, Tooltip, CircularProgress, 
  Slider, Button, Dialog, DialogTitle, DialogContent, DialogActions,  Switch,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import {
  Videocam as VideocamIcon,
  VideocamOff as VideocamOffIcon,
  Refresh as RefreshIcon,
  Settings as SettingsIcon,
  Fullscreen as FullscreenIcon,
  FullscreenExit as FullscreenExitIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  CropFree as RegionSelectIcon,
  CenterFocusStrong as CenterViewIcon,
  FiberManualRecord as RecordIcon,
  Stop as StopIcon,
  Warning as AlertIcon,
  ControlCamera as PTZIcon,
  PlayArrow as PlayIcon
} from '@mui/icons-material';
import webSocketService from '../services/websocketService';
import webcamManager from '../services/webcamManager';
import axios from 'axios';
import VideoTestPlayer from './VideoTestPlayer';

// Camera state reducer for better state management
const cameraReducer = (state, action) => {
  switch (action.type) {
    case 'LOADING_START':
      return { ...state, isLoading: true, error: null };
    case 'LOADING_END':
      return { ...state, isLoading: false };
    case 'CAMERA_ON':
      return { ...state, isCameraOn: true, isUsingWebcam: action.isWebcam || false, error: null, isLoading: false };
    case 'CAMERA_OFF':
      return { ...state, isCameraOn: false, isUsingWebcam: false };
    case 'SWITCH_TO_WEBCAM':
      return { ...state, isCameraOn: true, isUsingWebcam: true, error: null, isLoading: false };
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'SET_MOTION_DETECTED':
      return { ...state, motionDetected: action.payload };
    case 'SET_WS_CONNECTED':
      return { ...state, wsConnected: action.payload };
    case 'SET_RECONNECT_ATTEMPT':
      return { ...state, reconnectAttempt: action.payload };
    case 'SET_ZOOM_LEVEL':
      // FIXED: Better zoom level validation and clamping
      const clampedZoom = Math.max(0.1, Math.min(10, action.payload));
      return { ...state, zoomLevel: clampedZoom };
    case 'SET_PAN_OFFSET':
      // FIXED: Validate pan offsets to prevent infinite panning
      const { x, y } = action.payload;
      const maxPan = 1000; // Maximum pan distance
      const clampedPan = {
        x: Math.max(-maxPan, Math.min(maxPan, x || 0)),
        y: Math.max(-maxPan, Math.min(maxPan, y || 0))
      };
      return { ...state, panOffset: clampedPan };
    case 'RESET_VIEW':
      return { ...state, zoomLevel: 1, panOffset: { x: 0, y: 0 } };
    default:
      return state;
  }
};

const WebcamProcessor = ({ 
  cameraId, 
  type = 'webcam', 
  ipAddress, 
  streamConfig = {}, 
  onError,
  onMotionDetected,
  onRecordingStart,
  onRecordingStop,
  isFullscreen = false,
  onFullscreenToggle,
  cameraLocation,
  isPreview = false
}) => {
  // Create stable reference to streamConfig with useMemo
  const stableStreamConfig = useMemo(() => streamConfig, [JSON.stringify(streamConfig)]);
  
  // Use reducer for complex camera state management
  const [cameraState, dispatch] = useReducer(cameraReducer, {
    isLoading: false,
    isCameraOn: false,
    isUsingWebcam: false,
    error: null,
    motionDetected: false,
    wsConnected: false,
    reconnectAttempt: 0,
    zoomLevel: 1,
    panOffset: { x: 0, y: 0 }
  });
  
  // Extract state values from reducer for convenience
  const { 
    isLoading, isCameraOn, isUsingWebcam, error, motionDetected, 
    wsConnected, reconnectAttempt, zoomLevel, panOffset 
  } = cameraState;
  
  // CRITICAL FIX: Add refs to bypass stale closures
  const isCameraOnRef = useRef(isCameraOn);
  const zoomLevelRef = useRef(zoomLevel);
  const panOffsetRef = useRef(panOffset);
  
  // Update refs when state changes
  useEffect(() => {
    isCameraOnRef.current = isCameraOn;
  }, [isCameraOn]);
  
  useEffect(() => {
    zoomLevelRef.current = zoomLevel;
  }, [zoomLevel]);
  
  useEffect(() => {
    panOffsetRef.current = panOffset;
  }, [panOffset]);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [frameId, setFrameId] = useState(null);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [showVideoDebug, setShowVideoDebug] = useState(false);
  const [videoStats, setVideoStats] = useState({
    width: 0,
    height: 0,
    readyState: 0
  });
  const [isSelectingRegion, setIsSelectingRegion] = useState(false);
  const [selectionStart, setSelectionStart] = useState(null);
  const [selectionEnd, setSelectionEnd] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [showPTZControls, setShowPTZControls] = useState(false);
  const [ptzPresets, setPtzPresets] = useState([]);
  const [currentPreset, setCurrentPreset] = useState(null);
  const [motionDetectionEnabled, setMotionDetectionEnabled] = useState(true);
  const [motionThreshold, setMotionThreshold] = useState(30);
  const [previousFrame, setPreviousFrame] = useState(null);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const ws = useRef(null);
  const webcamManagerUnsubscribe = useRef(null);

  // Motion detection variables
  const motionDetectionInterval = useRef(null);
  const motionDetectionSensitivity = motionThreshold; // Lower is more sensitive
  const motionDetectionAreaThreshold = 0.01; // 1% of frame area

  // Recording variables
  const mediaRecorder = useRef(null);
  const recordedChunks = useRef([]);
  const recordingInterval = useRef(null);

  // Add state for violence detection - ENABLED BY DEFAULT for ALL cameras
  const [violenceDetectionEnabled, setViolenceDetectionEnabled] = useState(true);
  const [mlProcessingStatus, setMlProcessingStatus] = useState('disconnected'); // 'disconnected', 'connected', 'buffering', 'processing'
  const [detectionStats, setDetectionStats] = useState({
    framesProcessed: 0,
    violenceDetected: 0,
    lastDetection: null
  });

  // Add state for violence alert
  const [violenceAlert, setViolenceAlert] = useState(false);

  // Add state for anomaly alert
  const [anomalyAlert, setAnomalyAlert] = useState(null);
  const [alertVisible, setAlertVisible] = useState(false);

  // Add frameCount state variable
  const [frameCount, setFrameCount] = useState(0);
  
  // Add state for video test player
  const [showVideoTestPlayer, setShowVideoTestPlayer] = useState(false);

  // Touch event handlers for pinch zoom and pan
  const [lastTouchDistance, setLastTouchDistance] = useState(null);
  const [lastTouchCenter, setLastTouchCenter] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState(null);

  // Memoize expensive calculations
  const videoAspectRatio = useMemo(() => {
    return videoStats.width > 0 ? videoStats.width / videoStats.height : 16/9;
  }, [videoStats.width, videoStats.height]);

  const getTouchDistance = (touches) => {
    if (touches.length < 2) return null;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const getTouchCenter = (touches) => {
    if (touches.length === 0) return null;
    if (touches.length === 1) {
      const rect = canvasRef.current.getBoundingClientRect();
      return {
        x: touches[0].clientX - rect.left,
        y: touches[0].clientY - rect.top
      };
    }
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (touches[0].clientX + touches[1].clientX) / 2 - rect.left,
      y: (touches[0].clientY + touches[1].clientY) / 2 - rect.top
    };
  };

  const handleTouchStart = (e) => {
    e.preventDefault();
    const touches = Array.from(e.touches);
    
    if (touches.length === 1) {
      // Single touch - start dragging
      const rect = canvasRef.current.getBoundingClientRect();
      const touchCenter = {
        x: touches[0].clientX - rect.left,
        y: touches[0].clientY - rect.top
      };
      setIsDragging(true);
      setDragStart(touchCenter);
      setLastTouchCenter(touchCenter);
    } else if (touches.length === 2) {
      // Two touches - start pinch zoom
      const distance = getTouchDistance(touches);
      const center = getTouchCenter(touches);
      setLastTouchDistance(distance);
      setLastTouchCenter(center);
      setIsDragging(false);
    }
  };

  const handleTouchMove = (e) => {
    e.preventDefault();
    const touches = Array.from(e.touches);
    
    if (touches.length === 1 && isDragging && dragStart) {
      // Single touch drag - pan
      const rect = canvasRef.current.getBoundingClientRect();
      const currentTouch = {
        x: touches[0].clientX - rect.left,
        y: touches[0].clientY - rect.top
      };
      
      const deltaX = currentTouch.x - dragStart.x;
      const deltaY = currentTouch.y - dragStart.y;
      
      // Apply pan with zoom-aware sensitivity (same as mouse)
      const panSensitivity = 1 / Math.max(zoomLevel, 0.1);
      
      dispatch({
        type: 'SET_PAN_OFFSET',
        payload: {
          x: panOffset.x + (deltaX * panSensitivity),
          y: panOffset.y + (deltaY * panSensitivity)
        }
      });
      
      // Update drag start for smooth dragging
      setDragStart(currentTouch);
    } else if (touches.length === 2) {
      // Two touch pinch - zoom
      const currentDistance = getTouchDistance(touches);
      const currentCenter = getTouchCenter(touches);
      
      if (lastTouchDistance && currentDistance && lastTouchCenter) {
        // Calculate zoom factor based on distance change
        const distanceRatio = currentDistance / lastTouchDistance;
        const newZoomLevel = Math.max(0.1, Math.min(10, zoomLevel * distanceRatio));
        
        // Calculate pan adjustment to keep zoom centered on touch point
        if (Math.abs(newZoomLevel - zoomLevel) > 0.001) {
          const canvas = canvasRef.current;
          if (canvas) {
            // Use the center of the pinch gesture as zoom center
            const zoomCenterX = currentCenter.x - canvas.width / 2;
            const zoomCenterY = currentCenter.y - canvas.height / 2;
            
            const zoomRatio = newZoomLevel / zoomLevel;
            const newPanX = panOffset.x - zoomCenterX * (zoomRatio - 1);
            const newPanY = panOffset.y - zoomCenterY * (zoomRatio - 1);
            
            // Apply pan constraints
            const maxPanX = (canvas.width * (newZoomLevel - 1)) / 2;
            const maxPanY = (canvas.height * (newZoomLevel - 1)) / 2;
            
            const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, newPanX));
            const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, newPanY));
            
            dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoomLevel });
            dispatch({ type: 'SET_PAN_OFFSET', payload: { x: clampedPanX, y: clampedPanY } });
          }
        }
      }
      
      setLastTouchDistance(currentDistance);
      setLastTouchCenter(currentCenter);
    }
  };

  const handleTouchEnd = (e) => {
    e.preventDefault();
    
    // Reset all touch states
    setIsDragging(false);
    setDragStart(null);
    setLastTouchDistance(null);
    setLastTouchCenter(null);
  };

  // FIXED: Enhanced mouse wheel zoom with better center point calculation
  const handleWheel = (e) => {
    e.preventDefault();
    
    if (!canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const centerX = e.clientX - rect.left;
    const centerY = e.clientY - rect.top;
    
    // Improved zoom factor calculation
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoomLevel = Math.max(0.1, Math.min(10, zoomLevel * zoomFactor));
    
    // FIXED: Improved pan adjustment calculation for zoom towards mouse position
    if (newZoomLevel !== zoomLevel && Math.abs(newZoomLevel - zoomLevel) > 0.001) {
      const canvas = canvasRef.current;
      
      // Calculate zoom change ratio
      const zoomRatio = newZoomLevel / zoomLevel;
      
      // Calculate the position of the mouse relative to the center of the canvas
      const mousePosX = centerX - canvas.width / 2;
      const mousePosY = centerY - canvas.height / 2;
      
      // Calculate new pan offset to keep the mouse position fixed during zoom
      const newPanX = panOffset.x - mousePosX * (zoomRatio - 1);
      const newPanY = panOffset.y - mousePosY * (zoomRatio - 1);
      
      // Apply maximum pan constraints based on zoom level
      const maxPanX = (canvas.width * (newZoomLevel - 1)) / 2;
      const maxPanY = (canvas.height * (newZoomLevel - 1)) / 2;
      
      const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, newPanX));
      const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, newPanY));
      
      // Update zoom and pan
      dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoomLevel });
      dispatch({ type: 'SET_PAN_OFFSET', payload: { x: clampedPanX, y: clampedPanY } });
    }
  };

  // FIXED: Improved zoom functions with proper level management
  const zoomIn = (factor = 1.2) => {
    const newZoom = Math.min(10, zoomLevel * factor);
    if (Math.abs(newZoom - zoomLevel) > 0.001) {
      // Apply pan constraints for button-based zoom (zoom towards center)
      const canvas = canvasRef.current;
      if (canvas) {
        const zoomRatio = newZoom / zoomLevel;
        
        // For button zoom, keep existing pan but apply constraints
        const maxPanX = (canvas.width * (newZoom - 1)) / 2;
        const maxPanY = (canvas.height * (newZoom - 1)) / 2;
        
        const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, panOffset.x));
        const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, panOffset.y));
        
        dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoom });
        dispatch({ type: 'SET_PAN_OFFSET', payload: { x: clampedPanX, y: clampedPanY } });
      } else {
        dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoom });
      }
    }
  };

  const zoomOut = (factor = 1.2) => {
    const newZoom = Math.max(0.1, zoomLevel / factor);
    if (Math.abs(newZoom - zoomLevel) > 0.001) {
      // Apply pan constraints for button-based zoom
      const canvas = canvasRef.current;
      if (canvas) {
        const maxPanX = (canvas.width * (newZoom - 1)) / 2;
        const maxPanY = (canvas.height * (newZoom - 1)) / 2;
        
        const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, panOffset.x));
        const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, panOffset.y));
        
        dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoom });
        dispatch({ type: 'SET_PAN_OFFSET', payload: { x: clampedPanX, y: clampedPanY } });
      } else {
        dispatch({ type: 'SET_ZOOM_LEVEL', payload: newZoom });
      }
    }
  };

  const resetZoom = () => {
    dispatch({ type: 'RESET_VIEW' });
  };

  // FIXED: Enhanced pan handling with zoom-aware movement
  const handlePan = (direction) => {
    const panSpeed = 50 / zoomLevel; // Adjust pan speed based on zoom level
    const canvas = canvasRef.current;
    
    if (!canvas) return;
    
    // Calculate maximum allowed pan based on current zoom level
    const maxPanX = (canvas.width * (zoomLevel - 1)) / 2;
    const maxPanY = (canvas.height * (zoomLevel - 1)) / 2;
    
    let newPanX = panOffset.x;
    let newPanY = panOffset.y;
    
    switch (direction) {
      case 'up':
        newPanY = Math.max(-maxPanY, panOffset.y - panSpeed);
        break;
      case 'down':
        newPanY = Math.min(maxPanY, panOffset.y + panSpeed);
        break;
      case 'left':
        newPanX = Math.max(-maxPanX, panOffset.x - panSpeed);
        break;
      case 'right':
        newPanX = Math.min(maxPanX, panOffset.x + panSpeed);
        break;
      default:
        return;
    }
    
    dispatch({ type: 'SET_PAN_OFFSET', payload: { x: newPanX, y: newPanY } });
  };

  // FIXED: Enhanced network camera connection with better fallback handling
  const connectToNetworkCamera = async () => {
    console.log(`Connecting to camera ${cameraId}`, { ipAddress, streamConfig: stableStreamConfig });
    
    if (!cameraId) {
      throw new Error('Camera ID is required');
    }
    
    // Clean up any existing connections first
    if (ws.current && ws.current.readyState !== WebSocket.CLOSED) {
      ws.current.close();
      ws.current = null;
    }
    
    try {
      // Get authentication token
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication token not found - please log in again');
      }
      
      // Extended health check with better error handling
      const testSocket = new WebSocket('ws://localhost:5000/api/health-check');
      
      const connectionPromise = new Promise((resolve, reject) => {
        const connectionTimeout = setTimeout(() => {
          testSocket.close();
          reject(new Error('WebSocket server unavailable - will fallback to webcam'));
        }, 5000); // Increased timeout for better reliability
        
        testSocket.onopen = () => {
          clearTimeout(connectionTimeout);
          testSocket.close();
          resolve();
        };
        
        testSocket.onerror = (error) => {
          clearTimeout(connectionTimeout);
          testSocket.close();
          reject(new Error('WebSocket server error - will fallback to webcam'));
        };
      });
      
      await connectionPromise;
      
      // Connect to the actual camera stream with authentication
      const wsUrl = `ws://localhost:5000/api/cameras/${cameraId}/stream`;
      console.log(`Connecting to WebSocket: ${wsUrl}`);
      
      // Create WebSocket with authentication headers
      ws.current = new WebSocket(wsUrl);
      
      // Send authentication token after connection opens
      ws.current.onopen = () => {
        console.log(`WebSocket connection opened for camera ${cameraId}`);
        dispatch({ type: 'SET_WS_CONNECTED', payload: true });
        
        // Send authentication token
        ws.current.send(JSON.stringify({
          type: 'auth',
          token: token
        }));
      };
      
      const streamPromise = new Promise((resolve, reject) => {
        const streamTimeout = setTimeout(() => {
          if (ws.current) {
            ws.current.close();
            ws.current = null;
          }
          reject(new Error(`${type} camera connection timeout - will fallback to webcam`));
        }, 20000); // Increased timeout for IP cameras
        
        ws.current.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            
            if (message.type === 'auth_success') {
              console.log('Authentication successful for camera stream');
            } else if (message.type === 'auth_error') {
              clearTimeout(streamTimeout);
              console.log('Authentication failed for camera stream:', message.error);
              if (ws.current) {
                ws.current.close();
                ws.current = null;
              }
              reject(new Error(`Authentication failed: ${message.error} - will fallback to webcam`));
            } else if (message.type === 'stream_started') {
              clearTimeout(streamTimeout);
              console.log(`${type} camera stream started successfully for camera ${cameraId}`);
              dispatch({ type: 'CAMERA_ON', isWebcam: false });
              dispatch({ type: 'SET_RECONNECT_ATTEMPT', payload: 0 }); // Reset reconnect attempts
              resolve();
            } else if (message.type === 'stream_error') {
              clearTimeout(streamTimeout);
              console.log(`${type} camera stream failed:`, message.error);
              
              if (ws.current) {
                ws.current.close();
                ws.current = null;
              }
              
              // All errors should allow fallback for IP cameras
              reject(new Error(`${type} camera error: ${message.error} - will fallback to webcam`));
            }
          } catch (err) {
            console.error('Error parsing WebSocket message:', err);
          }
        };
        
        ws.current.onclose = (event) => {
          clearTimeout(streamTimeout);
          console.log(`WebSocket connection closed for camera ${cameraId}`, event.code);
          dispatch({ type: 'SET_WS_CONNECTED', payload: false });
          
          // Enhanced reconnection logic
          if (event.code === 4000) {
            reject(new Error(`${type} camera unavailable - will fallback to webcam`));
          } else if (isCameraOnRef.current && reconnectAttempt < 3) { // Increased retry attempts
            console.log(`Attempting to reconnect in 2s (${reconnectAttempt + 1}/3)`);
            setTimeout(() => {
              if (isCameraOnRef.current) {
                dispatch({ type: 'SET_RECONNECT_ATTEMPT', payload: reconnectAttempt + 1 });
                connectToNetworkCamera().catch(err => {
                  console.log('Reconnection failed:', err.message);
                  // After all reconnection attempts fail, try webcam fallback
                  if (reconnectAttempt >= 2) {
                    console.log('All reconnection attempts failed, trying webcam fallback...');
                    startWebcamWithManager().catch(webcamErr => {
                      console.error('Webcam fallback also failed:', webcamErr);
                      dispatch({ type: 'SET_ERROR', payload: 'All camera options failed' });
                    });
                  }
                });
              }
            }, 2000); // Increased retry delay
          }
        };
        
        ws.current.onerror = (error) => {
          clearTimeout(streamTimeout);
          console.error(`WebSocket connection error for ${wsUrl}`);
          if (ws.current) {
            ws.current.close();
            ws.current = null;
          }
          reject(new Error(`Failed to connect to ${type} camera - will fallback to webcam`));
        };
      });
      
      await streamPromise;
      
    } catch (error) {
      console.log(`Network camera connection failed: ${error.message}`);
      throw error; // Re-throw to be caught by setupCamera for fallback
    }
  };

  // FIXED: Process each video frame with zoom and pan - using refs to avoid stale closures
  const processFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isCameraOnRef.current) {
      return; // Stop processing if camera is off or elements don't exist
    }
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Check if video is ready
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || 
        video.videoWidth === 0 || 
        video.videoHeight === 0) {
      setVideoStats({
        width: video.videoWidth,
        height: video.videoHeight,
        readyState: video.readyState
      });
      if (isCameraOnRef.current) { // Only continue the loop if camera is still on
        const id = requestAnimationFrame(processFrame);
        setFrameId(id);
      }
      return;
    }
    
    // Get container dimensions
    const container = containerRef.current;
    if (!container) return;
    
    const rect = container.getBoundingClientRect();
    const containerWidth = rect.width;
    const containerHeight = rect.height;
    
    // Only resize canvas when dimensions actually change
    if (canvas.width !== containerWidth || canvas.height !== containerHeight) {
      canvas.width = containerWidth;
      canvas.height = containerHeight;
    }
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Save context state
    ctx.save();
    
    // Apply zoom and pan using refs (no stale closure issues)
    const effectiveZoomLevel = Math.max(0.1, Math.min(10, zoomLevelRef.current));
    const pan = { ...panOffsetRef.current };
    
    // Calculate video dimensions that maintain aspect ratio
    const videoAspect = video.videoWidth / video.videoHeight;
    const canvasAspect = canvas.width / canvas.height;
    
    let drawWidth, drawHeight, drawX, drawY;
    
    if (videoAspect > canvasAspect) {
      // Video is wider than canvas
      drawWidth = canvas.width * effectiveZoomLevel;
      drawHeight = drawWidth / videoAspect;
      drawX = (canvas.width - drawWidth) / 2 + pan.x;
      drawY = (canvas.height - drawHeight) / 2 + pan.y;
    } else {
      // Video is taller than canvas
      drawHeight = canvas.height * effectiveZoomLevel;
      drawWidth = drawHeight * videoAspect;
      drawX = (canvas.width - drawWidth) / 2 + pan.x;
      drawY = (canvas.height - drawHeight) / 2 + pan.y;
    }
    
    // Draw the video frame
    try {
      ctx.drawImage(video, drawX, drawY, drawWidth, drawHeight);
    } catch (err) {
      console.warn('Error drawing video frame:', err);
    }
    
    // Restore context state
    ctx.restore();
    
    // Draw selected region if any
    if (selectedRegion) {
      ctx.strokeStyle = 'red';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        selectedRegion.x,
        selectedRegion.y,
        selectedRegion.width,
        selectedRegion.height
      );
    }
    
    // Draw zoom level indicator
    if (effectiveZoomLevel !== 1) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(10, 10, 80, 25);
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.fillText(`${(effectiveZoomLevel * 100).toFixed(0)}%`, 15, 27);
    }
    
    // Send frame to ML service for violence detection (ALL cameras including preview)
    if (violenceDetectionEnabled && 
        mlProcessingStatus !== 'disconnected' && 
        shouldSendFrame() && 
        canvas.width > 0 && canvas.height > 0) {
      
      try {
        // Capture frame as base64 image
        const frameData = canvas.toDataURL('image/jpeg', 0.8);
        
        // Log frame sending for each camera
        console.log(`[Camera ${cameraId}] Sending frame to ML service`, {
          camera: `Camera ${cameraId}`,
          location: cameraLocation || 'Unknown Location',
          isPreview: isPreview,
          frameSize: `${canvas.width}x${canvas.height}`,
          timestamp: new Date().toISOString()
        });
        
        // Send to ML service
        webSocketService.send({
          type: 'frame',
          frame: frameData,
          cameraId: cameraId,
          cameraName: 'Camera ' + cameraId,
          cameraLocation: cameraLocation || 'Unknown Location',
          timestamp: new Date().toISOString()
        });
        
        // Update stats
        setDetectionStats(prev => ({
          ...prev,
          framesProcessed: prev.framesProcessed + 1
        }));
        
      } catch (error) {
        console.warn(`[Camera ${cameraId}] Error sending frame to ML service:`, error);
      }
    }
    
    // Continue the animation loop
    if (isCameraOnRef.current) {
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
    }
    
    // Update frame count for debugging
    setFrameCount(prev => prev + 1);
    
  }, []); // Empty dependency array - using refs avoids stale closures

  // Force redraw when zoom/pan changes
  useEffect(() => {
    if (isCameraOn && frameId) {
      cancelAnimationFrame(frameId);
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
    }
  }, [zoomLevel, panOffset, processFrame]);

  // Add this helper function to rate limit frame sending (10 FPS max)
  const shouldSendFrame = (() => {
    const minInterval = 100; // 100ms = max 10fps
    let lastSentTime = 0;
    
    return () => {
      const now = Date.now();
      if (now - lastSentTime >= minInterval) {
        lastSentTime = now;
        return true;
      }
      return false;
    };
  })();

  // Motion detection processing
  const detectMotion = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !motionDetectionEnabled) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    try {
      // Get current frame data
      const currentImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      if (!previousFrame) {
        // Store first frame for comparison
        setPreviousFrame(currentImageData);
        return;
      }
      
      // Compare with previous frame
      let diffCount = 0;
      const prevData = previousFrame.data;
      const currData = currentImageData.data;
      
      for (let i = 0; i < currData.length; i += 4) {
        // Simple pixel difference detection
        const prevAvg = (prevData[i] + prevData[i+1] + prevData[i+2]) / 3;
        const currAvg = (currData[i] + currData[i+1] + currData[i+2]) / 3;
        const diff = Math.abs(prevAvg - currAvg);
        
        if (diff > motionDetectionSensitivity) {
          diffCount++;
        }
      }
      
      // Calculate percentage of changed pixels
      const diffPercentage = diffCount / (canvas.width * canvas.height);
      
      // If significant motion detected
      if (diffPercentage > motionDetectionAreaThreshold) {
        dispatch({ type: 'SET_MOTION_DETECTED', payload: true });
        if (onMotionDetected) {
          onMotionDetected({
            cameraId,
            timestamp: new Date().toISOString(),
            intensity: diffPercentage
          });
        }
        
        // Highlight motion area (optional)
        ctx.strokeStyle = '#FF0000';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
      } else {
        dispatch({ type: 'SET_MOTION_DETECTED', payload: false });
      }
      
      // Store current frame for next comparison
      setPreviousFrame(currentImageData);
    } catch (err) {
      console.error('Motion detection error:', err);
    }
  }, [previousFrame, motionDetectionEnabled, motionDetectionSensitivity, cameraId, onMotionDetected]);

  // Initialize motion detection
  useEffect(() => {
    if (isCameraOn && motionDetectionEnabled) {
      motionDetectionInterval.current = setInterval(detectMotion, 500); // Check every 500ms
    } else {
      clearInterval(motionDetectionInterval.current);
    }
    
    return () => {
      clearInterval(motionDetectionInterval.current);
    };
  }, [isCameraOn, motionDetectionEnabled, detectMotion]);

  // Initialize ML WebSocket connection
  useEffect(() => {
    // Enable violence detection for ALL cameras (live view AND preview)
    if (violenceDetectionEnabled && cameraId && isCameraOn) {
      console.log(`[Camera ${cameraId}] Connecting to ML service for violence detection...`);
      webSocketService.connect();
      
      // Set up ML service listeners
      const messageListener = webSocketService.addListener('message', handleMLMessage);
      const openListener = webSocketService.addListener('open', () => {
        console.log(`[Camera ${cameraId}] ML WebSocket connected`);
        setMlProcessingStatus('connected');
        
        // Log ML service readiness
        console.log(`🔗 [Camera ${cameraId}] ML SERVICE READY FOR VIOLENCE DETECTION`, {
          camera: `Camera ${cameraId}`,
          location: cameraLocation || 'Unknown Location',
          mode: isPreview ? 'Preview Mode' : 'Live View Mode',
          status: 'ML WebSocket Connected',
          ready: 'System ready to process video frames',
          timestamp: new Date().toISOString()
        });
        
        // Send camera info to ML service
        webSocketService.send({
          type: 'camera_info',
          cameraId: cameraId,
          cameraName: 'Camera ' + cameraId,
          cameraLocation: cameraLocation || 'Unknown Location',
          timestamp: new Date().toISOString()
        });
      });
      
      const closeListener = webSocketService.addListener('close', () => {
        console.log(`[Camera ${cameraId}] ML WebSocket disconnected`);
        setMlProcessingStatus('disconnected');
      });

      const errorListener = webSocketService.addListener('error', (error) => {
        console.error(`[Camera ${cameraId}] ML WebSocket error:`, error);
        setMlProcessingStatus('disconnected');
      });

      return () => {
        messageListener();
        openListener();
        closeListener();
        errorListener();
      };
    }
  }, [violenceDetectionEnabled, cameraId, isCameraOn, cameraLocation]);

  // Handle ML service messages
  const handleMLMessage = (message) => {
    switch (message.type) {
      case 'processing_status':
        if (message.status === 'buffering') {
          console.log(`[Camera ${cameraId}] ML Service: Buffering frames`);
          setMlProcessingStatus('buffering');
        } else if (message.status === 'processing') {
          console.log(`[Camera ${cameraId}] ML Service: Processing frame`);
          setMlProcessingStatus('processing');
        }
        break;
        
      case 'anomaly_detected':
        console.log(`🚨 [Camera ${cameraId}] VIOLENCE DETECTED!`, {
          camera: `Camera ${cameraId}`,
          location: cameraLocation || 'Unknown Location',
          type: message.data.type || 'violence',
          confidence: (message.data.confidence * 100).toFixed(1) + '%',
          severity: message.data.severityLevel || 'medium',
          timestamp: message.data.timestamp || new Date().toISOString(),
          isPreview: isPreview,
          data: message.data
        });
        setMlProcessingStatus('connected');
        
        // Update detection stats
        setDetectionStats(prev => ({
          ...prev,
          violenceDetected: prev.violenceDetected + 1,
          lastDetection: message.data
        }));
        
        // Show violence alert (for both live view AND preview)
        setAnomalyAlert({
          type: message.data.type || 'violence',
          confidence: message.data.confidence || 0,
          severity: message.data.severityLevel || 'medium',
          eventType: message.data.eventType || 'violence',
          timestamp: message.data.timestamp || new Date().toISOString(),
          boundingBox: message.data.boundingBox
        });
        setAlertVisible(true);
        
        // Auto-hide alert after 10 seconds for high severity, 5 for others
        const hideDelay = message.data.severityLevel === 'high' ? 10000 : 5000;
        setTimeout(() => {
          setAlertVisible(false);
        }, hideDelay);
        
        // Notify parent component
        if (onMotionDetected) {
          onMotionDetected({
            cameraId,
            type: 'violence',
            confidence: message.data.confidence,
            severity: message.data.severityLevel,
            timestamp: message.data.timestamp,
            data: message.data
          });
        }
        break;
        
      case 'processing_error':
        console.error(`[Camera ${cameraId}] ML processing error:`, message.error);
        setMlProcessingStatus('connected'); // Stay connected but note the error
        break;
        
      default:
        console.log(`[Camera ${cameraId}] Unknown ML message:`, message);
        break;
    }
  };

  // Handle mouse events for region selection
  const handleMouseDown = (e) => {
    e.preventDefault();
    
    if (isSelectingRegion) {
      // Region selection mode
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelectionStart({ x, y });
      setSelectionEnd({ x, y });
    } else {
      // Regular pan mode - start dragging
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setIsDragging(true);
      setDragStart({ x, y });
    }
  };

  const handleMouseMove = (e) => {
    e.preventDefault();
    
    if (isSelectingRegion && selectionStart) {
      // Region selection mode
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setSelectionEnd({ x, y });
    } else if (isDragging && dragStart && !isSelectingRegion) {
      // Regular pan mode - handle dragging
      const rect = canvasRef.current.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;
      
      const deltaX = currentX - dragStart.x;
      const deltaY = currentY - dragStart.y;
      
      // Apply pan with zoom-aware sensitivity
      const panSensitivity = 1 / Math.max(zoomLevel, 0.1);
      
      dispatch({
        type: 'SET_PAN_OFFSET',
        payload: {
          x: panOffset.x + (deltaX * panSensitivity),
          y: panOffset.y + (deltaY * panSensitivity)
        }
      });
      
      // Update drag start position for smooth dragging
      setDragStart({ x: currentX, y: currentY });
    }
  };

  // FIXED: Enhanced region selection and mouse drag handling
  const handleMouseUp = () => {
    if (isSelectingRegion && selectionStart && selectionEnd) {
      // Handle region selection completion
      const canvas = canvasRef.current;
      if (!canvas) return;

      const region = {
        x: Math.min(selectionStart.x, selectionEnd.x),
        y: Math.min(selectionStart.y, selectionEnd.y),
        width: Math.abs(selectionEnd.x - selectionStart.x),
        height: Math.abs(selectionEnd.y - selectionStart.y)
      };

      // Only process region if it's large enough (minimum 20x20 pixels)
      if (region.width > 20 && region.height > 20) {
        setSelectedRegion(region);

        // FIXED: Improved auto-zoom to selected region calculation
        const container = containerRef.current;
        if (container) {
          const containerRect = container.getBoundingClientRect();
          
          // Calculate zoom level to fit region with some padding
          const padding = 0.1; // 10% padding
          const availableWidth = containerRect.width * (1 - padding);
          const availableHeight = containerRect.height * (1 - padding);
          
          const widthRatio = availableWidth / region.width;
          const heightRatio = availableHeight / region.height;
          const optimalZoom = Math.min(widthRatio, heightRatio, 10); // Cap at max zoom
          
          // Calculate center of selected region
          const regionCenterX = region.x + (region.width / 2);
          const regionCenterY = region.y + (region.height / 2);
          
          // Calculate required pan offset to center the region
          const canvasCenterX = canvas.width / 2;
          const canvasCenterY = canvas.height / 2;
          
          const panX = (canvasCenterX - regionCenterX) * optimalZoom;
          const panY = (canvasCenterY - regionCenterY) * optimalZoom;
          
          // Apply zoom and pan with smooth transition
          dispatch({ type: 'SET_ZOOM_LEVEL', payload: optimalZoom });
          dispatch({ type: 'SET_PAN_OFFSET', payload: { x: panX, y: panY } });
        }
      }

      // Reset selection state
      setIsSelectingRegion(false);
      setSelectionStart(null);
      setSelectionEnd(null);
    }
    
    // Always reset dragging state
    setIsDragging(false);
    setDragStart(null);
  };

  // Recording functions
  const startRecording = () => {
    if (!canvasRef.current || isRecording) return;
    
    try {
      const canvas = canvasRef.current;
      const stream = canvas.captureStream(30); // 30 FPS
      
      recordedChunks.current = [];
      mediaRecorder.current = new MediaRecorder(stream, {
        mimeType: 'video/webm'
      });
      
      mediaRecorder.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunks.current.push(e.data);
        }
      };
      
      mediaRecorder.current.onstop = () => {
        const blob = new Blob(recordedChunks.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        
        // Create download link
        const a = document.createElement('a');
        a.href = url;
        a.download = `recording-${cameraId}-${new Date().toISOString()}.webm`;
        a.click();
        
        if (onRecordingStop) {
          onRecordingStop({
            cameraId,
            duration: recordingTime,
            timestamp: new Date().toISOString()
          });
        }
      };
      
      mediaRecorder.current.start(1000); // Collect data every second
      setIsRecording(true);
      setRecordingTime(0);
      
      // Update recording timer
      recordingInterval.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
      if (onRecordingStart) {
        onRecordingStart(cameraId);
      }
    } catch (err) {
      console.error('Recording error:', err);
      dispatch({ type: 'SET_ERROR', payload: 'Recording failed: ' + err.message });
    }
  };

  const stopRecording = () => {
    if (!isRecording || !mediaRecorder.current) return;
    
    mediaRecorder.current.stop();
    clearInterval(recordingInterval.current);
    setIsRecording(false);
    
    // Stop all tracks
    if (mediaRecorder.current.stream) {
      mediaRecorder.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  // PTZ Preset functions
  const savePreset = (name) => {
    const newPreset = {
      id: Date.now().toString(),
      name: name || `Preset ${ptzPresets.length + 1}`,
      zoom: zoomLevel,
      pan: { ...panOffset },
      timestamp: new Date().toISOString()
    };
    
    setPtzPresets(prev => [...prev, newPreset]);
    return newPreset;
  };

  const recallPreset = (preset) => {
    dispatch({ type: 'SET_ZOOM_LEVEL', payload: preset.zoom });
    dispatch({ type: 'SET_PAN_OFFSET', payload: preset.pan });
    setCurrentPreset(preset);
  };

  // Setup WebSocket connection and event listeners
  useEffect(() => {
    console.log(`Initializing camera ${cameraId} of type ${type}`, { ipAddress, streamConfig });
    
    const initCamera = async () => {
      try {
        dispatch({ type: 'CLEAR_ERROR' });
        
        if (type === 'webcam' || (!ipAddress && !streamConfig.url)) {
          console.log('Starting local webcam');
          await startWebcamWithManager();
        } else {
          console.log('Connecting to network camera', { ipAddress, streamConfig });
          await connectToNetworkCamera();
        }
      } catch (err) {
        console.error('Error initializing camera:', err);
        dispatch({ type: 'SET_ERROR', payload: `Failed to initialize camera: ${err.message}` });
        if (onError) {
          onError(err);
        }
      }
    };
    
    initCamera();
    
    return () => {
      stopCamera();
    };
  }, [cameraId, type, ipAddress, JSON.stringify(streamConfig)]);

  // Get available cameras - now using webcamManager
  const getAvailableCameras = async () => {
    try {
      const cameras = await webcamManager.getAvailableCameras();
      setAvailableCameras(cameras);
      
      // Select the default camera if available
      if (cameras.length > 0 && !selectedCamera) {
        setSelectedCamera(cameras[0].deviceId);
      }
      return cameras;
    } catch (err) {
      console.error('Error getting cameras:', err);
      return [];
    }
  };

  // Initialize camera based on type - consolidated init logic
  useEffect(() => {
    async function setupCamera() {
    // Get available cameras on initial load
      await getAvailableCameras();
    
      dispatch({ type: 'LOADING_START' });
      dispatch({ type: 'CLEAR_ERROR' });
      
      try {
        // In preview mode, use webcam as fallback more aggressively to avoid conflicts
        if (isPreview) {
          console.log(`Preview mode: Starting camera ${cameraId} with type ${type}`);
          
          // For preview mode, prioritize webcam fallback for stability
          if (type === 'webcam') {
            console.log('Preview mode: Starting webcam directly');
            await startWebcamWithManager();
          } else {
            // For IP cameras in preview mode, try connection but fallback faster
            console.log(`Preview mode: Attempting ${type} camera with quick fallback`);
            try {
              // Use a shorter timeout for preview mode
              const originalTimeout = 5000;
              await Promise.race([
                connectToNetworkCamera(),
                new Promise((_, reject) => 
                  setTimeout(() => reject(new Error('Preview timeout')), originalTimeout)
                )
              ]);
              console.log(`Preview mode: ${type} camera connected successfully`);
            } catch (previewError) {
              console.log(`Preview mode: ${type} camera failed, using webcam fallback:`, previewError.message);
              await startWebcamWithManager();
            }
          }
          
          dispatch({ type: 'LOADING_END' });
          return;
        }
        
        // For IP cameras (type === 'ip' or 'ipcam'), try network connection first
        if (type === 'ip' || type === 'ipcam' || type === 'rtsp') {
          console.log(`Attempting to connect to ${type} camera...`);
          try {
            await connectToNetworkCamera();
            console.log(`${type} camera connected successfully`);
            return;
          } catch (networkError) {
            console.log(`${type} camera connection failed, falling back to webcam:`, networkError.message);
            
            // Clear any error state before trying webcam
            dispatch({ type: 'CLEAR_ERROR' });
            
            // Fall through to webcam fallback
            console.log('Starting webcam as fallback...');
            try {
              await startWebcamWithManager();
              console.log('Webcam fallback successful');
              return;
            } catch (webcamError) {
              console.error('Webcam fallback failed:', webcamError.message);
              throw new Error(`${type} camera not accessible and webcam fallback failed: ${webcamError.message}`);
            }
          }
        }
        
        // For webcam type
      if (type === 'webcam') {
          console.log('Starting webcam as primary camera...');
          await startWebcamWithManager();
      } else {
          throw new Error(`Unsupported camera type: ${type}`);
      }
    } catch (err) {
        console.error('Error initializing camera:', err);
        dispatch({ type: 'SET_ERROR', payload: `Failed to initialize camera: ${err.message}` });
      
        // Last resort: try webcam if we haven't already
        if (type !== 'webcam') {
          console.log('Last resort: attempting webcam fallback...');
          try {
            await startWebcamWithManager();
            dispatch({ type: 'CLEAR_ERROR' }); // Clear error if webcam works
          } catch (webcamError) {
            console.error('Final webcam fallback failed:', webcamError);
            dispatch({ type: 'SET_ERROR', payload: 'All camera options failed. Please check permissions.' });
          }
        }
        
        if (onError) {
          onError(err);
      }
    } finally {
        dispatch({ type: 'LOADING_END' });
    }
    }
    
    setupCamera();

    // Comprehensive cleanup
    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
      if (ws.current) {
        ws.current.close();
        ws.current = null;
      }
      if (webcamManagerUnsubscribe.current) {
        webcamManagerUnsubscribe.current();
        webcamManagerUnsubscribe.current = null;
      }
      if (motionDetectionInterval.current) {
        clearInterval(motionDetectionInterval.current);
      }
      if (recordingInterval.current) {
        clearInterval(recordingInterval.current);
      }
      if (mediaRecorder.current && mediaRecorder.current.state !== 'inactive') {
        mediaRecorder.current.stop();
      }
      dispatch({ type: 'CAMERA_OFF' });
    };
  }, [cameraId, type, ipAddress, stableStreamConfig, isPreview]);

  // Update video element visibility when debug mode changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.style.display = showVideoDebug ? 'block' : 'none';
    }
  }, [showVideoDebug]);

  // Start local webcam using WebcamManager - FIXED for black screen issue
  const startWebcamWithManager = async () => {
    try {
      const video = videoRef.current;
      if (!video) {
        throw new Error('Video element not available');
      }
      
      console.log(`Requesting webcam access for camera ${cameraId}...`);
      
      // CRITICAL FIX: Stop any existing streams first
      if (video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
      }
      
      // Register with webcam manager and handle stream updates
      webcamManagerUnsubscribe.current = webcamManager.registerListener(cameraId, (stream, isActive) => {
        try {
          if (isActive && stream) {
            console.log('Webcam callback: Setting stream to video element', {
              streamActive: stream.active,
              streamId: stream.id,
              videoTracks: stream.getVideoTracks().length
            });
            
            video.srcObject = stream;
            
            const handleVideoReady = () => {
              console.log(`Webcam connected: ${video.videoWidth}x${video.videoHeight}`);
              
              // Force canvas resize to ensure proper dimensions
              const container = containerRef.current;
              if (container && canvasRef.current) {
                const rect = container.getBoundingClientRect();
                const containerWidth = rect.width;
                const containerHeight = rect.height;
                canvasRef.current.width = containerWidth;
                canvasRef.current.height = containerHeight;
                console.log('Forced canvas resize:', containerWidth, 'x', containerHeight);
              }
              
              dispatch({ type: 'SWITCH_TO_WEBCAM' });
              
              // Start processing frames immediately
              console.log('Starting frame processing...');
              if (frameId) {
                cancelAnimationFrame(frameId);
              }
              const id = requestAnimationFrame(processFrame);
              setFrameId(id);
              console.log('Frame processing started with ID:', id);
            };
            
            // FIXED: Better event handling for video ready state
            video.onloadedmetadata = () => {
              console.log('Video onloadedmetadata event fired');
              if (video.videoWidth > 0) {
                handleVideoReady();
              }
            };
            
            video.oncanplay = () => {
              console.log('Video can play event fired');
              if (video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0 && !isCameraOnRef.current) {
                console.log('Video ready via oncanplay event, starting processing');
                handleVideoReady();
              }
            };
            
            // FIXED: Add error boundary for video element
            video.onerror = (error) => {
              console.error('Video element error:', error);
              dispatch({ type: 'SET_ERROR', payload: 'Video playback error' });
            };
            
            // FIXED: Better play handling
            video.play().then(() => {
              console.log('Video play() succeeded');
              
              // Fallback timeout check
              setTimeout(() => {
                if (video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0 && !isCameraOnRef.current) {
                  console.log('Fallback video check passed, starting processing');
                  handleVideoReady();
                }
              }, 2000); // Extended timeout for better fallback
              
            }).catch(playError => {
              console.warn('Video play failed:', playError);
            });
            
            // Immediate check for already loaded metadata
            if (video.readyState >= HTMLMediaElement.HAVE_METADATA && video.videoWidth > 0) {
              console.log('Video metadata already available, starting processing immediately');
              handleVideoReady();
            }
            
          } else {
            // Stream stopped or not active
            console.log('Webcam callback: Stream stopped or not active');
            if (video.srcObject) {
              video.srcObject.getTracks().forEach(track => track.stop());
              video.srcObject = null;
            }
            dispatch({ type: 'CAMERA_OFF' });
            if (frameId) {
              cancelAnimationFrame(frameId);
              setFrameId(null);
            }
          }
        } catch (error) {
          console.error('Error in webcam manager callback:', error);
          dispatch({ type: 'SET_ERROR', payload: `Webcam callback error: ${error.message}` });
        }
      });
      
      // Request webcam access through manager
      await webcamManager.requestWebcam(cameraId, selectedCamera);
      
    } catch (err) {
      console.error('Error starting webcam:', err);
      
      // Provide more specific error messages
      let errorMessage = 'Failed to start webcam';
      if (err.name === 'NotAllowedError') {
        errorMessage = 'Camera access denied. Please allow camera permissions and try again.';
      } else if (err.name === 'NotFoundError') {
        errorMessage = 'No camera found. Please connect a camera and try again.';
      } else if (err.name === 'NotReadableError') {
        errorMessage = 'Camera is already in use by another application.';
      } else if (err.name === 'AbortError' || err.message.includes('interrupted') || err.message.includes('aborted')) {
        errorMessage = 'Camera access was interrupted. This is normal in development mode.';
        console.warn('Webcam access interrupted (normal in React Strict Mode):', err.message);
        return; // Don't set error state for abort errors
      } else if (err.message.includes('request already in progress')) {
        errorMessage = 'Camera is being accessed by another component. Please wait.';
      } else if (err.message.includes('cancelled')) {
        console.warn('Webcam request was cancelled:', err.message);
        return; // Don't show as error
      } else {
        errorMessage = `Failed to start webcam: ${err.message}`;
      }
      
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      if (onError) onError(errorMessage);
      throw new Error(errorMessage);
    }
  };

  // Update the original startWebcam to use the manager
  const startWebcam = async () => {
    await startWebcamWithManager();
  };

  // FIXED: Stop camera with proper cleanup
  const stopCamera = () => {
    if (frameId) {
      cancelAnimationFrame(frameId);
      setFrameId(null);
    }
    
    // Stop all tracks if using webcam
    const video = videoRef.current;
    if (video && video.srcObject) {
      video.srcObject.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }
    
    // Clean up WebSocket connection
    if (ws.current && ws.current.readyState !== WebSocket.CLOSED) {
      ws.current.close();
      ws.current = null;
    }
    
    if (webcamManagerUnsubscribe.current) {
      webcamManagerUnsubscribe.current();
      webcamManagerUnsubscribe.current = null;
    }
    
    dispatch({ type: 'CAMERA_OFF' });
  };

  // FIXED: Toggle camera with proper fallback mechanism
  const toggleCamera = async () => {
    if (isCameraOn) {
      stopCamera();
    } else {
      dispatch({ type: 'LOADING_START' });
      try {
        // Try network camera first for non-webcam types
        if (type === 'ip' || type === 'ipcam' || type === 'rtsp' || type === 'ptz_camera') {
          try {
            console.log(`Attempting ${type} camera connection...`);
            await connectToNetworkCamera();
          } catch (networkError) {
            console.log(`${type} camera failed, falling back to webcam:`, networkError.message);
            dispatch({ type: 'SWITCH_TO_WEBCAM' });
            await startWebcamWithManager();
          }
        } else {
          // Direct webcam access for webcam type
          await startWebcamWithManager();
        }
      } catch (error) {
        console.error('Camera toggle failed:', error);
        dispatch({ type: 'SET_ERROR', payload: error.message });
        if (onError) onError(error.message);
      } finally {
        dispatch({ type: 'LOADING_END' });
      }
    }
  };

  // FIXED: Enhanced fullscreen functionality with proper event handling
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (!isCameraOn) return;
      
      // Prevent default for all camera control keys
      switch (e.key) {
        case 'f':
        case 'F':
          e.preventDefault();
          if (onFullscreenToggle) onFullscreenToggle();
          break;
        case '=':
        case '+':
          e.preventDefault();
          zoomIn();
          break;
        case '-':
        case '_':
          e.preventDefault();
          zoomOut();
          break;
        case '0':
          e.preventDefault();
          resetZoom();
          break;
        case 'Escape':
          e.preventDefault();
          if (isFullscreen && onFullscreenToggle) {
            onFullscreenToggle();
          }
          // Also exit region selection mode
          if (isSelectingRegion) {
            setIsSelectingRegion(false);
            setSelectionStart(null);
            setSelectionEnd(null);
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          handlePan('up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          handlePan('down');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          handlePan('left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          handlePan('right');
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          setIsSelectingRegion(!isSelectingRegion);
          break;
        default:
          break;
      }
    };

    // FIXED: Add event listener to document for global keyboard shortcuts
    if (isCameraOn) {
      document.addEventListener('keydown', handleKeyPress, { passive: false });
    }
    
    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [isFullscreen, isCameraOn, onFullscreenToggle, zoomLevel, panOffset, isSelectingRegion]);

  // FIXED: Enhanced fullscreen button handler with better error handling
  const handleFullscreen = () => {
    const container = containerRef.current;
    if (!container) {
      console.warn('Container not available for fullscreen');
      return;
    }
    
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().then(() => {
          console.log('Exited fullscreen successfully');
        }).catch(err => {
          console.error('Exit fullscreen failed:', err);
        });
      } else {
        container.requestFullscreen().then(() => {
          console.log('Entered fullscreen successfully');
        }).catch(err => {
          console.error('Enter fullscreen failed:', err);
          // Try alternative fullscreen methods
          if (container.webkitRequestFullscreen) {
            container.webkitRequestFullscreen();
          } else if (container.mozRequestFullScreen) {
            container.mozRequestFullScreen();
          } else if (container.msRequestFullscreen) {
            container.msRequestFullscreen();
          }
        });
      }
    } catch (error) {
      console.error('Fullscreen operation failed:', error);
    }
    
    // Always call the toggle callback
    if (onFullscreenToggle) onFullscreenToggle();
  };

  // FIXED: Setup camera with proper error handling and fallback
  useEffect(() => {
    let isCancelled = false;
    
    const initCamera = async () => {
      if (isPreview || !cameraId) return;
      
      dispatch({ type: 'LOADING_START' });
      dispatch({ type: 'CLEAR_ERROR' });
      
      try {
        // Enhanced fallback logic for IP cameras
        if (type === 'ip' || type === 'ipcam' || type === 'rtsp' || type === 'ptz_camera') {
          try {
            if (!isCancelled) {
              console.log(`Attempting ${type} camera connection...`);
              await connectToNetworkCamera();
              console.log(`${type} camera connected successfully`);
              return;
            }
          } catch (networkError) {
            if (!isCancelled) {
              console.log(`${type} camera failed, initiating webcam fallback:`, networkError.message);
              
              // Clear error state before fallback
              dispatch({ type: 'CLEAR_ERROR' });
              
              // Give user a moment to see what happened
              setTimeout(async () => {
                if (!isCancelled) {
                  try {
                    console.log('Starting webcam fallback...');
                    await startWebcamWithManager();
                    console.log('Webcam fallback successful');
                    
                    // Show a brief success message about fallback
                    dispatch({ type: 'CLEAR_ERROR' });
                  } catch (webcamError) {
                    console.error('Webcam fallback failed:', webcamError.message);
                    dispatch({ type: 'SET_ERROR', payload: `${type} camera unavailable. Webcam fallback also failed: ${webcamError.message}` });
                  }
                }
              }, 1000);
            }
          }
        } else if (type === 'webcam') {
          // Direct webcam for webcam type
          if (!isCancelled) {
            console.log('Starting webcam as primary camera...');
            await startWebcamWithManager();
          }
        } else {
          throw new Error(`Unsupported camera type: ${type}`);
        }
      } catch (error) {
        if (!isCancelled) {
          console.error('Camera initialization failed:', error);
          dispatch({ type: 'SET_ERROR', payload: `Camera initialization failed: ${error.message}` });
          if (onError) onError(error.message);
        }
      } finally {
        if (!isCancelled) {
          dispatch({ type: 'LOADING_END' });
        }
      }
    };
    
    initCamera();

    // Enhanced cleanup function
    return () => {
      isCancelled = true;
      
      if (frameId) {
        cancelAnimationFrame(frameId);
        setFrameId(null);
      }
      
      if (ws.current && ws.current.readyState !== WebSocket.CLOSED) {
        ws.current.close();
        ws.current = null;
      }
      
      if (webcamManagerUnsubscribe.current) {
        webcamManagerUnsubscribe.current();
        webcamManagerUnsubscribe.current = null;
      }
      
      if (motionDetectionInterval.current) {
        clearInterval(motionDetectionInterval.current);
        motionDetectionInterval.current = null;
      }
      
      if (recordingInterval.current) {
        clearInterval(recordingInterval.current);
        recordingInterval.current = null;
      }
      
      if (mediaRecorder.current && mediaRecorder.current.state !== 'inactive') {
        try {
          mediaRecorder.current.stop();
        } catch (e) {
          console.warn('Error stopping media recorder:', e);
        }
      }
      
      dispatch({ type: 'CAMERA_OFF' });
    };
  }, [cameraId, type, ipAddress, stableStreamConfig, isPreview]);

  // Enhanced debug information
  const getDebugInfo = () => {
    if (!showVideoDebug) return null;
    
    return (
      <Box sx={{
        position: 'absolute',
        bottom: 8,
        left: 120,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 1,
        borderRadius: 1,
        color: 'white',
        fontSize: '0.75rem',
        zIndex: 15,
        maxWidth: '300px'
      }}>
        <Typography variant="caption" component="div">
          Video: {videoStats.width}x{videoStats.height} | Ready: {videoStats.readyState}
        </Typography>
        <Typography variant="caption" component="div">
          Canvas: {canvasRef.current?.width || 0}x{canvasRef.current?.height || 0}
        </Typography>
        <Typography variant="caption" component="div">
          Zoom: {zoomLevel.toFixed(2)}x | Pan: ({panOffset.x.toFixed(0)}, {panOffset.y.toFixed(0)})
        </Typography>
        <Typography variant="caption" component="div">
          Cameras: {availableCameras.length} detected | Selected: {selectedCamera || 'default'}
        </Typography>
        <Typography variant="caption" component="div">
          Frame: {frameCount} | Motion: {motionDetected ? 'YES' : 'NO'}
        </Typography>
        <Typography variant="caption" component="div">
          ML Status: {mlProcessingStatus} | Frames Sent: {detectionStats.framesProcessed}
        </Typography>
        <Typography variant="caption" component="div">
          Violence Detected: {detectionStats.violenceDetected}
        </Typography>
        <Typography variant="caption" component="div">
          WebSocket: {wsConnected ? 'Connected' : 'Disconnected'}
        </Typography>
        <Typography variant="caption" component="div">
          Controls: F=Fullscreen, +/-=Zoom, 0=Reset, Arrows=Pan, Esc=Exit
        </Typography>
      </Box>
    );
  };

  // Determine if we should show "Refresh" or "Retry connection" based on camera type and status
  const getRetryButtonText = () => {
    if (type === 'ipcam' && isCameraOn) {
      return "Refresh";
    }
    return "Retry connection";
  };

  // Test violence detection function
  const testViolenceDetection = async () => {
    console.log(`[Camera ${cameraId}] Test violence detection triggered`, {
      camera: `Camera ${cameraId}`,
      location: cameraLocation || 'Unknown Location',
      isPreview: isPreview,
      timestamp: new Date().toISOString()
    });
    
    try {
      // Use deterministic parameter for reliable testing
      const response = await axios.get('/api/test-video?deterministic=true');
      
      console.log(`[Camera ${cameraId}] Test response:`, response.data);
      
      // Check if anomaly was detected in the test video
      if (response.data.anomaly_detected || 
          (response.data.results && response.data.results.some(r => r.is_anomaly))) {
        
        // Get the highest confidence result
        const results = response.data.results || [];
        const bestResult = results.reduce((best, current) => 
          current.confidence > best.confidence ? current : best, 
          { confidence: 0 }
        );
        
        console.log(`✅ [Camera ${cameraId}] Test violence detection SUCCESS`, {
          camera: `Camera ${cameraId}`,
          location: cameraLocation || 'Unknown Location',
          isPreview: isPreview,
          type: bestResult.type || 'violence',
          confidence: (bestResult.confidence * 100).toFixed(1) + '%',
          severity: bestResult.severity_level || 'high',
          timestamp: new Date().toISOString()
        });
        
        // Set the alert states
        dispatch({ type: 'SET_MOTION_DETECTED', payload: true });
        setAnomalyAlert({
          type: bestResult.type || 'violence',
          confidence: bestResult.confidence || 0.85,
          severity: bestResult.severity_level || 'high',
          eventType: bestResult.event_type || 'violence',
          timestamp: new Date().toISOString()
        });
        setAlertVisible(true);
        
        // Notify parent if needed
        if (onMotionDetected) {
          onMotionDetected({
            cameraId,
            timestamp: new Date().toISOString(),
            confidence: bestResult.confidence || 0.85,
            type: bestResult.type || 'violence',
            severity: bestResult.severity_level || 'high'
          });
        }
        
        // Auto-hide alert after 5 seconds
        setTimeout(() => {
          setAlertVisible(false);
          dispatch({ type: 'SET_MOTION_DETECTED', payload: false });
        }, 5000);
        
      } else {
        console.log(`ℹ️ [Camera ${cameraId}] Test completed - No anomaly detected`, {
          camera: `Camera ${cameraId}`,
          isPreview: isPreview,
          timestamp: new Date().toISOString()
        });
        
        // Show a brief "test completed" message
        setAnomalyAlert({
          type: 'normal',
          confidence: 0.95,
          severity: 'info',
          eventType: 'test',
          timestamp: new Date().toISOString()
        });
        setAlertVisible(true);
        
        setTimeout(() => {
          setAlertVisible(false);
        }, 2000);
      }
      
    } catch (error) {
      console.error(`❌ [Camera ${cameraId}] Violence detection test FAILED:`, {
        camera: `Camera ${cameraId}`,
        isPreview: isPreview,
        error: error.message,
        timestamp: new Date().toISOString()
      });
      
      // Show error alert
      setAnomalyAlert({
        type: 'error',
        confidence: 0,
        severity: 'error',
        eventType: 'test_failed',
        timestamp: new Date().toISOString(),
        message: 'Test failed: ' + error.message
      });
      setAlertVisible(true);
      
      setTimeout(() => {
        setAlertVisible(false);
      }, 3000);
    }
  };

  // Add ResizeObserver for proper canvas sizing
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    
    if (!canvas || !container) return;
    
    // Initial resize
    const initialResize = () => {
      const rect = container.getBoundingClientRect();
      const { width, height } = rect;
      if (width > 0 && height > 0) {
        canvas.width = width;
        canvas.height = height;
        console.log('Initial canvas resize:', width, 'x', height);
      }
    };
    
    // Force initial resize
    setTimeout(initialResize, 100);
    
    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          console.log('ResizeObserver canvas resize:', width, 'x', height);
        }
      }
    });
    
    resizeObserver.observe(container);
    
    // Also listen for window resize
    const handleWindowResize = () => {
      setTimeout(() => {
        const rect = container.getBoundingClientRect();
        const { width, height } = rect;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          console.log('Window resize canvas update:', width, 'x', height);
        }
      }, 100);
    };
    
    window.addEventListener('resize', handleWindowResize);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, []);

  // Debug function to manually trigger camera processing
  const debugStartProcessing = () => {
    console.log('Debug: Manually triggering camera processing');
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    
    if (!video) {
      console.log('Debug: No video element');
      return;
    }
    
    if (!canvas) {
      console.log('Debug: No canvas element');
      return;
    }
    
    if (!container) {
      console.log('Debug: No container element');
      return;
    }
    
    // Force container and canvas resize
    const rect = container.getBoundingClientRect();
    console.log('Debug: Container rect:', rect);
    
    if (rect.width > 0 && rect.height > 0) {
      canvas.width = rect.width;
      canvas.height = rect.height;
      console.log('Debug: Forced canvas resize to:', rect.width, 'x', rect.height);
    }
    
    console.log('Debug: Video state', {
      readyState: video.readyState,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      srcObject: !!video.srcObject,
      paused: video.paused,
      currentTime: video.currentTime,
      duration: video.duration
    });
    
    if (video.srcObject && video.videoWidth > 0) {
      console.log('Debug: Video seems ready, setting camera on');
      dispatch({ type: 'CAMERA_ON', isWebcam: true });
      dispatch({ type: 'CLEAR_ERROR' });
      dispatch({ type: 'LOADING_END' });
      
      // Start processing frames
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
      console.log('Debug: Started frame processing with ID:', id);
      
      // Force an immediate frame draw
      setTimeout(() => {
        processFrame();
      }, 100);
    } else {
      console.log('Debug: Video not ready or no source');
    }
  };
  
  // Function to force refresh the canvas and video
  const forceRefresh = () => {
    console.log('Force refresh triggered');
    const container = containerRef.current;
    const canvas = canvasRef.current;
    
    if (container && canvas) {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      console.log('Force refresh: Canvas resized to', rect.width, 'x', rect.height);
      
      // Reset zoom and pan
      dispatch({ type: 'RESET_VIEW' });
      
      // Trigger a frame processing if camera is on
      if (isCameraOn) {
        processFrame();
      }
    }
  };

  // Log camera initialization with violence detection status
  useEffect(() => {
    console.log(`[Camera ${cameraId}] Initialized`, {
      camera: `Camera ${cameraId}`,
      type: type,
      isPreview: isPreview,
      violenceDetectionEnabled: violenceDetectionEnabled,
      location: cameraLocation || 'Unknown Location',
      timestamp: new Date().toISOString()
    });

    // Summary log for violence detection system status
    if (violenceDetectionEnabled) {
      console.log(`🛡️ [Camera ${cameraId}] VIOLENCE DETECTION SYSTEM ACTIVE`, {
        message: '🚨 Violence detection is NOW ENABLED for this camera',
        details: {
          camera: `Camera ${cameraId}`,
          mode: isPreview ? 'Preview Mode' : 'Live View Mode',
          type: type,
          location: cameraLocation || 'Unknown Location',
          features: [
            '✅ Real-time frame analysis',
            '✅ ML service integration',
            '✅ Automatic anomaly alerts',
            '✅ Console logging for incidents',
            '✅ Database storage of detections'
          ],
          frameRate: '10 FPS max processing',
          alertDuration: 'High severity: 10s, Medium/Low: 5s',
          testButton: 'Available for manual testing'
        },
        timestamp: new Date().toISOString()
      });
    }
  }, [cameraId, type, isPreview, violenceDetectionEnabled, cameraLocation]);

  return (
    <Box 
      ref={containerRef}
      sx={{ 
        position: 'relative', 
        width: '100%', 
        height: isPreview ? '100%' : '100%',
        minHeight: isPreview ? '200px' : '400px', // Ensure minimum height
        overflow: 'hidden',
        backgroundColor: '#111',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Video element - hidden by default unless in debug mode */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ 
          display: showVideoDebug ? 'block' : 'none',
          position: showVideoDebug ? 'absolute' : 'static',
          top: 0,
          left: 0,
          width: '50%',
          height: '50%',
          zIndex: 10
        }}
      />

      {/* Canvas element where processed video is displayed */}
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          flex: 1, // Take up remaining space
          objectFit: 'cover',
          backgroundColor: '#222',
          cursor: isSelectingRegion 
            ? 'crosshair' 
            : isDragging 
              ? 'grabbing' 
              : zoomLevel > 1 
                ? 'grab' 
                : 'default',
          display: 'block', // Ensure canvas is displayed
          userSelect: 'none', // Prevent text selection
          touchAction: 'none' // Prevent default touch behaviors
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        tabIndex={0} // Make canvas focusable for keyboard events
        onKeyDown={(e) => {
          // Handle keyboard shortcuts directly on canvas
          switch (e.key) {
            case '=':
            case '+':
              e.preventDefault();
              zoomIn();
              break;
            case '-':
            case '_':
              e.preventDefault();
              zoomOut();
              break;
            case '0':
              e.preventDefault();
              resetZoom();
              break;
            case 'ArrowUp':
              e.preventDefault();
              handlePan('up');
              break;
            case 'ArrowDown':
              e.preventDefault();
              handlePan('down');
              break;
            case 'ArrowLeft':
              e.preventDefault();
              handlePan('left');
              break;
            case 'ArrowRight':
              e.preventDefault();
              handlePan('right');
              break;
            default:
              break;
          }
        }}
      />
      
      {/* Selection overlay for region selection */}
      {isSelectingRegion && selectionStart && selectionEnd && (
        <Box sx={{
          position: 'absolute',
          left: Math.min(selectionStart.x, selectionEnd.x),
          top: Math.min(selectionStart.y, selectionEnd.y),
          width: Math.abs(selectionEnd.x - selectionStart.x),
          height: Math.abs(selectionEnd.y - selectionStart.y),
          border: '2px dashed #00ff00',
          backgroundColor: 'rgba(0, 255, 0, 0.1)',
          pointerEvents: 'none',
          zIndex: 10
        }} />
      )}

      {/* Region selection instruction */}
      {isSelectingRegion && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: 2,
          borderRadius: 1,
          textAlign: 'center',
          pointerEvents: 'none',
          zIndex: 15
        }}>
          <Typography variant="h6">Region Selection Mode</Typography>
          <Typography variant="body2">
            Click and drag to select an area to zoom into
          </Typography>
          <Typography variant="caption">
            Click anywhere outside to cancel
          </Typography>
        </Box>
      )}

      {/* Controls help overlay */}
      {!isPreview && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          left: 8,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          color: 'white',
          padding: 1,
          borderRadius: 1,
          fontSize: '0.7rem',
          zIndex: 15,
          opacity: showPTZControls ? 1 : 0.7,
          transition: 'opacity 0.3s'
        }}>
          <Typography variant="caption" component="div">
            🖱️ Scroll: Zoom | 🖱️ Drag: Pan | 🖱️ Select: Region Zoom
          </Typography>
          <Typography variant="caption" component="div">
            📱 Pinch: Zoom | 📱 Touch: Pan
          </Typography>
          {isFullscreen && (
            <Typography variant="caption" component="div">
              ⌨️ F: Exit | +/-: Zoom | 0: Reset | ←↑↓→: Pan | R: Region | Esc: Exit
            </Typography>
          )}
          {isSelectingRegion && (
            <Typography variant="caption" component="div" sx={{ color: '#ff6b6b' }}>
              🎯 Click and drag to select zoom region | Esc: Cancel
            </Typography>
          )}
        </Box>
      )}

      {/* Current zoom level indicator */}
      {(zoomLevel > 1 || selectedRegion) && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          right: 120,
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          padding: '2px 8px',
          borderRadius: 1,
          fontSize: '0.8rem',
          zIndex: 15
        }}>
          {zoomLevel.toFixed(1)}x
          {selectedRegion && (
            <Typography variant="caption" component="div">
              Region: {selectedRegion.width}×{selectedRegion.height}
            </Typography>
          )}
        </Box>
      )}
      
      {/* Loading indicator */}
      {isLoading && (
        <Box sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,0.7)',
          zIndex: 20
        }}>
          <CircularProgress color="primary" />
          {!isPreview && (
            <Typography color="white" sx={{ ml: 2, mt: 1 }}>
              {type === 'ip' || type === 'ipcam' ? 'Connecting to IP camera...' : 'Loading camera...'}
            </Typography>
          )}
        </Box>
      )}
      
      {/* Motion detection indicator */}
      {motionDetected && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          left: 8,
          backgroundColor: 'rgba(255,0,0,0.7)',
          color: 'white',
          padding: '4px 8px',
          borderRadius: 1,
          display: 'flex',
          alignItems: 'center',
          zIndex: 15
        }}>
          <AlertIcon sx={{ mr: 1 }} />
          <Typography variant="caption">MOTION DETECTED</Typography>
        </Box>
      )}
      
      {/* ML Status Indicator - Show for ALL cameras including preview */}
      {violenceDetectionEnabled && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          backgroundColor: mlProcessingStatus === 'connected' ? 'rgba(0,255,0,0.7)' :
                          mlProcessingStatus === 'buffering' ? 'rgba(255,255,0,0.7)' :
                          mlProcessingStatus === 'processing' ? 'rgba(0,150,255,0.7)' :
                          'rgba(255,0,0,0.7)',
          color: 'white',
          padding: '4px 8px',
          borderRadius: 1,
          fontSize: '0.75rem',
          zIndex: 15,
          display: 'flex',
          alignItems: 'center',
          gap: 1
        }}>
          <Box sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: 'currentColor',
            animation: mlProcessingStatus === 'processing' ? 'pulse 1s infinite' : 'none'
          }} />
          {mlProcessingStatus === 'connected' ? 'ML Ready' :
           mlProcessingStatus === 'buffering' ? 'Buffering' :
           mlProcessingStatus === 'processing' ? 'Processing' :
           'ML Offline'}
        </Box>
      )}
      
      {/* Recording indicator */}
      {isRecording && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: 8,
          left: 120,
          backgroundColor: 'rgba(255,0,0,0.7)',
          color: 'white',
          padding: '4px 8px',
          borderRadius: 1,
          display: 'flex',
          alignItems: 'center',
          zIndex: 15
        }}>
          <RecordIcon sx={{ mr: 1, fontSize: '1rem' }} />
          <Typography variant="caption">
            REC {Math.floor(recordingTime / 60).toString().padStart(2, '0')}:
            {(recordingTime % 60).toString().padStart(2, '0')}
          </Typography>
        </Box>
      )}
      
      {/* Hide controls in preview mode */}
      {!isPreview && (
        <>
          {/* Zoom controls */}
          <Box sx={{
            position: 'absolute',
            bottom: 8,
            left: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            zIndex: 15
          }}>
            <Tooltip title="Zoom In">
              <IconButton
                onClick={() => zoomIn()}
                sx={{
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                }}
              >
                <ZoomInIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Zoom Out">
              <IconButton
                onClick={() => zoomOut()}
                sx={{
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                }}
              >
                <ZoomOutIcon />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Reset View">
              <IconButton
                onClick={resetZoom}
                sx={{
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                }}
              >
                <CenterViewIcon />
              </IconButton>
            </Tooltip>
            
            {/* FIXED: Enhanced region selection button */}
            <Tooltip title="Select Region to Zoom (R key)">
              <IconButton
                onClick={() => {
                  setIsSelectingRegion(!isSelectingRegion);
                  if (isSelectingRegion) {
                    // Cancel current selection
                    setSelectionStart(null);
                    setSelectionEnd(null);
                    setSelectedRegion(null);
                  }
                }}
                sx={{
                  backgroundColor: isSelectingRegion ? 'rgba(255,0,0,0.7)' : 'rgba(0,0,0,0.5)',
                  color: 'white',
                  '&:hover': { backgroundColor: isSelectingRegion ? 'rgba(255,0,0,0.9)' : 'rgba(0,0,0,0.7)' }
                }}
              >
                <RegionSelectIcon />
              </IconButton>
            </Tooltip>
          </Box>
          
          {/* Main controls */}
          <Box sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            zIndex: 15
          }}>
            {/* Error message */}
            {error && (
              <Typography color="error" align="center" sx={{ 
                backgroundColor: 'rgba(0, 0, 0, 0.7)', 
                padding: 1, 
                borderRadius: 1,
                maxWidth: '200px'
              }}>
                {error}
              </Typography>
            )}
            
            {/* Camera status indicator */}
            {isCameraOn && (
              <Typography variant="caption" color="white" sx={{ 
                backgroundColor: 'rgba(0, 0, 0, 0.7)', 
                padding: 1, 
                borderRadius: 1 
              }}>
                {isUsingWebcam ? 'Using Webcam' : 'Using IP Camera'}
              </Typography>
            )}
            
            {/* Camera control buttons */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              {/* Webcam toggle button */}
              {(type === 'webcam' || error) && (
                <Tooltip title={isCameraOn ? "Turn off camera" : "Turn on camera"}>
                  <IconButton
                    onClick={toggleCamera}
                    sx={{
                      backgroundColor: 'rgba(0,0,0,0.5)',
                      color: 'white',
                      '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                    }}
                  >
                    {isCameraOn ? <VideocamOffIcon /> : <VideocamIcon />}
                  </IconButton>
                </Tooltip>
              )}
              
              {/* Refresh button */}
              <Tooltip title="Refresh camera and canvas">
                <IconButton
                  onClick={forceRefresh}
                  sx={{
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                  }}
                >
                  <RefreshIcon />
                </IconButton>
              </Tooltip>
              
              {/* Recording button */}
              <Tooltip title={isRecording ? "Stop recording" : "Start recording"}>
                <IconButton
                  onClick={isRecording ? stopRecording : startRecording}
                  sx={{
                    backgroundColor: isRecording ? 'rgba(255,0,0,0.7)' : 'rgba(0,0,0,0.5)',
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                  }}
                >
                  {isRecording ? <StopIcon /> : <RecordIcon />}
                </IconButton>
              </Tooltip>
              
              {/* Fullscreen button */}
              <Tooltip title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
                <IconButton
                  onClick={handleFullscreen}
                  sx={{
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                  }}
                >
                  {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                </IconButton>
              </Tooltip>
              
              {/* PTZ controls button */}
              <Tooltip title="PTZ Controls">
                <IconButton
                  onClick={() => setShowPTZControls(!showPTZControls)}
                  sx={{
                    backgroundColor: showPTZControls ? 'rgba(255,165,0,0.7)' : 'rgba(0,0,0,0.5)',
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                  }}
                >
                  <PTZIcon />
                </IconButton>
              </Tooltip>
              
              {/* Settings button */}
              <Tooltip title="Camera Settings">
                <IconButton
                  onClick={() => setShowSettingsDialog(true)}
                  sx={{
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
                  }}
                >
                  <SettingsIcon />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
          
          {/* Debug information */}
          {getDebugInfo()}

          {/* PTZ controls panel */}
          {showPTZControls && !isPreview && (
            <Box sx={{
              position: 'absolute',
              bottom: 80,
              left: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              backgroundColor: 'rgba(0,0,0,0.7)',
              borderRadius: 2,
              padding: 1,
              zIndex: 15
            }}>
              {/* Up arrow */}
              <IconButton
                onClick={() => handlePan('up')}
                sx={{
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
                }}
              >
                <span style={{ fontSize: '24px' }}>⬆️</span>
              </IconButton>
              
              {/* Left, Center, Right row */}
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <IconButton
                  onClick={() => handlePan('left')}
                  sx={{
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
                  }}
                >
                  <span style={{ fontSize: '24px' }}>⬅️</span>
                </IconButton>
                
                <IconButton
                  onClick={resetZoom}
                  sx={{
                    color: 'white',
                    margin: '0 8px',
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
                  }}
                >
                  <CenterViewIcon />
                </IconButton>
                
                <IconButton
                  onClick={() => handlePan('right')}
                  sx={{
                    color: 'white',
                    '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
                  }}
                >
                  <span style={{ fontSize: '24px' }}>➡️</span>
                </IconButton>
              </Box>
              
              {/* Down arrow */}
              <IconButton
                onClick={() => handlePan('down')}
                sx={{
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
                }}
              >
                <span style={{ fontSize: '24px' }}>⬇️</span>
              </IconButton>
              
              {/* Zoom level indicator */}
              <Typography variant="caption" color="white" sx={{ mt: 1 }}>
                Zoom: {zoomLevel.toFixed(1)}x
              </Typography>
            </Box>
          )}
        </>
      )}

      {/* Settings Dialog - hidden in preview mode */}
      {!isPreview && (
        <Dialog open={showSettingsDialog} onClose={() => setShowSettingsDialog(false)}>
          <DialogTitle>Camera Settings</DialogTitle>
          <DialogContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 300 }}>
              <FormControl fullWidth sx={{ mt: 2 }}>
                <InputLabel>Camera Selection</InputLabel>
                <Select
                  value={selectedCamera || ''}
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  label="Camera Selection"
                >
                  {availableCameras.map((camera, index) => (
                    <MenuItem key={camera.deviceId} value={camera.deviceId}>
                      Camera {index + 1}: {camera.label || `Camera ${index + 1}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <Box>
                <Typography gutterBottom>Motion Detection</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2">Enabled</Typography>
                  <Switch
                    checked={motionDetectionEnabled}
                    onChange={(e) => setMotionDetectionEnabled(e.target.checked)}
                  />
                </Box>
              </Box>
              
              {motionDetectionEnabled && (
                <Box>
                  <Typography gutterBottom>Motion Sensitivity</Typography>
                  <Slider
                    value={motionThreshold}
                    onChange={(e, value) => setMotionThreshold(value)}
                    min={10}
                    max={50}
                    step={5}
                    valueLabelDisplay="auto"
                  />
                </Box>
              )}
              
              <Box>
                <Typography gutterBottom>PTZ Presets</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {ptzPresets.map(preset => (
                    <Box key={preset.id} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography>{preset.name}</Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button size="small" onClick={() => recallPreset(preset)}>Recall</Button>
                        <Button size="small" color="error">Delete</Button>
                      </Box>
                    </Box>
                  ))}
                  <Button 
                    variant="outlined" 
                    onClick={() => {
                      const name = prompt('Enter preset name:');
                      if (name) savePreset(name);
                    }}
                  >
                    Add New Preset
                  </Button>
                </Box>
              </Box>
              
              <Box>
                <Typography gutterBottom>Debug Options</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2">Show Video Element</Typography>
                  <Switch
                    checked={showVideoDebug}
                    onChange={(e) => setShowVideoDebug(e.target.checked)}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary">
                  Shows the raw video element for debugging
                </Typography>
                <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Button 
                    variant="outlined" 
                    size="small" 
                    onClick={debugStartProcessing}
                    color="warning"
                  >
                    Force Start Processing
                  </Button>
                  <Button 
                    variant="outlined" 
                    size="small" 
                    onClick={forceRefresh}
                    color="info"
                  >
                    Force Refresh Canvas
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    Manually trigger camera processing if stuck
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Camera State: {isCameraOn ? 'ON' : 'OFF'} | 
                    Zoom: {zoomLevel.toFixed(2)}x | 
                    Pan: ({panOffset.x.toFixed(0)}, {panOffset.y.toFixed(0)})
                  </Typography>
                </Box>
              </Box>
              
              <Box>
                <Typography gutterBottom>Canvas Fitting</Typography>
                <Typography variant="body2" gutterBottom>
                  Current: {videoStats.width}x{videoStats.height} → {canvasRef.current?.width || 0}x{canvasRef.current?.height || 0}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Video is automatically scaled to fill the canvas while maintaining aspect ratio
                </Typography>
              </Box>
              
              <Box>
                <Typography gutterBottom>Violence Detection</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2">Enable ML Processing</Typography>
                  <Switch
                    checked={violenceDetectionEnabled}
                    onChange={(e) => setViolenceDetectionEnabled(e.target.checked)}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary">
                  Sends video frames to ML service for real-time violence detection
                </Typography>
                
                {violenceDetectionEnabled && (
                  <Box sx={{ mt: 2, p: 2, bgcolor: 'background.paper', borderRadius: 1 }}>
                    <Typography variant="body2" gutterBottom>Detection Stats:</Typography>
                    <Typography variant="caption" component="div">
                      Status: {mlProcessingStatus}
                    </Typography>
                    <Typography variant="caption" component="div">
                      Frames Processed: {detectionStats.framesProcessed}
                    </Typography>
                    <Typography variant="caption" component="div">
                      Violence Detected: {detectionStats.violenceDetected}
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShowSettingsDialog(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Connection status indicator - hidden in preview mode */}
      {!isPreview && (
        wsConnected ? (
          <Tooltip title="Connected to server">
            <Box sx={{
              position: 'absolute',
              top: 8,
              right: 100,
              backgroundColor: 'rgba(0,255,0,0.5)',
              width: 12,
              height: 12,
              borderRadius: '50%',
              zIndex: 15
            }} />
          </Tooltip>
        ) : (
          <Tooltip title="Disconnected from server">
            <Box sx={{
              position: 'absolute',
              top: 8,
              right: 100,
              backgroundColor: 'rgba(255,0,0,0.5)',
              width: 12,
              height: 12,
              borderRadius: '50%',
              zIndex: 15
            }} />
          </Tooltip>
        )
      )}

      {/* Violence Alert Overlay - Show for ALL cameras including preview */}
      {alertVisible && anomalyAlert && (
        <Box 
          sx={{
            position: 'absolute',
            top: 10,
            left: 10,
            right: 10,
            padding: 2,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            color: 'white',
            borderRadius: 1,
            display: 'flex',
            alignItems: 'center',
            zIndex: 10,
            border: anomalyAlert.severity === 'high' || anomalyAlert.severity === 'critical' ? 
              '2px solid #ff0000' : 
              anomalyAlert.severity === 'medium' ? 
              '2px solid #ff9900' : 
              '2px solid #ffff00'
          }}
        >
          <AlertIcon 
            sx={{ 
              mr: 2, 
              color: anomalyAlert.severity === 'high' || anomalyAlert.severity === 'critical' ? 'error.main' : 
                     anomalyAlert.severity === 'medium' ? 'warning.main' : 'info.main',
              fontSize: '2rem'
            }} 
          />
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
              {anomalyAlert.type.toUpperCase()} Detected!
            </Typography>
            <Typography variant="body2">
              Confidence: {(anomalyAlert.confidence * 100).toFixed(1)}% | 
              Severity: {anomalyAlert.severity} |
              Event Type: {anomalyAlert.eventType || 'unknown'}
            </Typography>
            <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
              {new Date(anomalyAlert.timestamp).toLocaleTimeString()} | Camera: {cameraId} | {isPreview ? 'Preview' : 'Live'}
            </Typography>
          </Box>
        </Box>
      )}

      {/* Test Violence Detection button - Show for ALL cameras including preview */}
      {violenceDetectionEnabled && (
        <Box sx={{
          position: 'absolute',
          bottom: '20px',
          right: '20px',
          zIndex: 100,
          display: 'flex',
          flexDirection: 'column',
          gap: 1
        }}>
          {/* <Button
            variant="contained"
            color="error"
            onClick={testViolenceDetection}
            startIcon={<AlertIcon />}
            size={isPreview ? 'small' : 'medium'}
            sx={{
              backgroundColor: 'rgba(255,0,0,0.7)',
              color: 'white',
              '&:hover': { backgroundColor: 'rgba(255,0,0,0.9)' }
            }}
          >
            Test Violence Detection
          </Button> */}
          
          <Button
            variant="contained"
            color="primary"
            onClick={() => setShowVideoTestPlayer(true)}
            startIcon={<PlayIcon />}
            size={isPreview ? 'small' : 'medium'}
            sx={{
              backgroundColor: 'rgba(0,100,255,0.7)',
              color: 'white',
              '&:hover': { backgroundColor: 'rgba(0,100,255,0.9)' }
            }}
          >
            🎬 Video Test
          </Button>
        </Box>
      )}

      {/* Error message with retry button */}
      {error && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          padding: 2,
          borderRadius: 1,
          maxWidth: '80%',
          textAlign: 'center',
          zIndex: 30
        }}>
          <Typography color="error" gutterBottom>
            {error}
          </Typography>
          <Button 
            variant="contained" 
            color="primary" 
            onClick={toggleCamera}
            sx={{ mt: 1 }}
          >
            {getRetryButtonText()}
          </Button>
        </Box>
      )}

      {/* FIXED: Enhanced region selection instruction overlay */}
      {isSelectingRegion && !isPreview && (
        <Box sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          color: 'white',
          padding: 2,
          borderRadius: 2,
          textAlign: 'center',
          zIndex: 20,
          border: '2px solid #ff6b6b'
        }}>
          <Typography variant="h6" sx={{ color: '#ff6b6b' }}>Region Selection Mode</Typography>
          <Typography variant="body2">
            Click and drag to select an area to zoom into
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 1 }}>
            Press R or Esc to cancel
          </Typography>
        </Box>
      )}
      
      {/* Video Test Player */}
      <VideoTestPlayer
        open={showVideoTestPlayer}
        onClose={() => setShowVideoTestPlayer(false)}
        testVideo="nonviolence.mp4" 
      />
    </Box>
  );
};

export default WebcamProcessor;