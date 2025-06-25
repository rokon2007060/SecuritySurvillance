import React, { useEffect, useRef, useState, useCallback } from 'react';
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
  ControlCamera as PTZIcon
} from '@mui/icons-material';
import webSocketService from '../services/websocketService';
import axios from 'axios';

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
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [error, setError] = useState(null);
  const [frameId, setFrameId] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isUsingWebcam, setIsUsingWebcam] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(null);
  const [showVideoDebug, setShowVideoDebug] = useState(false);
  const [videoStats, setVideoStats] = useState({
    width: 0,
    height: 0,
    readyState: 0
  });
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isSelectingRegion, setIsSelectingRegion] = useState(false);
  const [selectionStart, setSelectionStart] = useState(null);
  const [selectionEnd, setSelectionEnd] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [motionDetected, setMotionDetected] = useState(false);
  const [showPTZControls, setShowPTZControls] = useState(false);
  const [ptzPresets, setPtzPresets] = useState([]);
  const [currentPreset, setCurrentPreset] = useState(null);
  const [motionDetectionEnabled, setMotionDetectionEnabled] = useState(true);
  const [motionThreshold, setMotionThreshold] = useState(30);
  const [previousFrame, setPreviousFrame] = useState(null);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const ws = useRef(null);

  // Motion detection variables
  const motionDetectionInterval = useRef(null);
  const motionDetectionSensitivity = motionThreshold; // Lower is more sensitive
  const motionDetectionAreaThreshold = 0.01; // 1% of frame area

  // Recording variables
  const mediaRecorder = useRef(null);
  const recordedChunks = useRef([]);
  const recordingInterval = useRef(null);

  // Add these state variables
  const [wsConnected, setWsConnected] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  // Add state for violence alert
  const [violenceAlert, setViolenceAlert] = useState(false);

  // Add state for anomaly alert
  const [anomalyAlert, setAnomalyAlert] = useState(null);
  const [alertVisible, setAlertVisible] = useState(false);

  // Add frameCount state variable
  const [frameCount, setFrameCount] = useState(0);

  // Process each video frame with zoom and pan
  const processFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    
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
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
      return;
    }
    
    // Get container dimensions
    const container = containerRef.current;
    if (!container) return;
    
    // Fixed dimensions for the canvas based on container size
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    
    // Only update canvas dimensions if they don't match container or aren't set
    if (canvas.width !== containerWidth || canvas.height !== containerHeight) {
      canvas.width = containerWidth;
      canvas.height = containerHeight;
      console.log(`Canvas resized to: ${containerWidth}x${containerHeight}`);
    }

    // Update video stats
    setVideoStats({
      width: video.videoWidth,
      height: video.videoHeight,
      readyState: video.readyState
    });

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Calculate zoom and pan parameters with constraints
    const effectiveZoomLevel = Math.max(0.1, Math.min(10, zoomLevel));
    
    const zoomWidth = video.videoWidth / effectiveZoomLevel;
    const zoomHeight = video.videoHeight / effectiveZoomLevel;
    
    // Constrain pan offset to prevent going too far off-screen
    const maxPanX = (video.videoWidth - zoomWidth) / 2;
    const maxPanY = (video.videoHeight - zoomHeight) / 2;
    
    const constrainedPanX = Math.max(-maxPanX, Math.min(maxPanX, panOffset.x));
    const constrainedPanY = Math.max(-maxPanY, Math.min(maxPanY, panOffset.y));
    
    const zoomX = (video.videoWidth - zoomWidth) / 2 + constrainedPanX;
    const zoomY = (video.videoHeight - zoomHeight) / 2 + constrainedPanY;
    
    // Ensure we don't try to draw outside the source image
    const safeZoomX = Math.max(0, Math.min(video.videoWidth - zoomWidth, zoomX));
    const safeZoomY = Math.max(0, Math.min(video.videoHeight - zoomHeight, zoomY));
    const safeZoomWidth = Math.min(video.videoWidth - safeZoomX, zoomWidth);
    const safeZoomHeight = Math.min(video.videoHeight - safeZoomY, zoomHeight);
    
    // Avoid drawing if we have invalid dimensions
    if (safeZoomWidth <= 0 || safeZoomHeight <= 0 || canvas.width <= 0 || canvas.height <= 0) {
      console.warn("Invalid draw dimensions, skipping frame");
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
      return;
    }
    
    // Draw the zoomed and panned video frame
    try {
      ctx.drawImage(
        video,
        safeZoomX, safeZoomY, safeZoomWidth, safeZoomHeight, // source rectangle
        0, 0, canvas.width, canvas.height // destination rectangle
      );
    } catch (err) {
      console.error('Error drawing video to canvas:', err);
    }

    // Apply grayscale effect
    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      for (let i = 0; i < data.length; i += 4) {
        const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
        data[i] = avg;     // red
        data[i + 1] = avg; // green
        data[i + 2] = avg; // blue
      }
      ctx.putImageData(imageData, 0, 0);
    } catch (err) {
      console.error('Error processing frame:', err);
    }

    // Draw selection rectangle if in selection mode
    if (isSelectingRegion && selectionStart && selectionEnd) {
      ctx.strokeStyle = '#FF0000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const width = selectionEnd.x - selectionStart.x;
      const height = selectionEnd.y - selectionStart.y;
      ctx.rect(selectionStart.x, selectionStart.y, width, height);
      ctx.stroke();
    }

    // Draw selected region if exists
    if (selectedRegion && !isSelectingRegion) {
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(selectedRegion.x, selectedRegion.y, selectedRegion.width, selectedRegion.height);
      ctx.stroke();
    }

    // Send frame to backend for ML processing with rate limiting
    if (isCameraOn && canvasRef.current && wsConnected && !isPreview) {
      // Implement better rate limiting - use different rates for preview vs full view
      const frameSkip = isPreview ? 16 : 8; // Skip more frames in preview mode
      
      if (frameCount % frameSkip === 0) {
        try {
          // Get frame data from canvas at reduced quality (0.5) to minimize data size
          const frameData = canvas.toDataURL('image/jpeg', isPreview ? 0.3 : 0.5);
          
          // Debug info about frame size
          const frameSize = Math.round((frameData.length * 0.75) / 1024);
          console.debug(`Frame size: ~${frameSize}KB`);
          
          // Send frame with camera metadata
          webSocketService.send({
            type: 'frame',
            cameraId: cameraId,
            frame: frameData,
            cameraLocation: cameraLocation || 'Unknown Location',
            cameraName: type === 'webcam' ? 'Webcam' : 'IP Camera',
            frameId: frameCount, // Add frame ID for tracking
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          console.error('Error sending frame to ML service:', error);
        }
      }
      // Use the state setter function to update frameCount
      setFrameCount(prevCount => prevCount + 1);
    }

    // Request next frame with reduced frequency for preview mode
    if (isPreview) {
      // Use a slower frame rate for previews to reduce CPU usage
      setTimeout(() => {
        const id = requestAnimationFrame(processFrame);
        setFrameId(id);
      }, 100); // 10 FPS for preview
    } else {
      const id = requestAnimationFrame(processFrame);
      setFrameId(id);
    }
  }, [zoomLevel, panOffset, isSelectingRegion, selectionStart, selectionEnd, selectedRegion, cameraId, cameraLocation, isCameraOn, wsConnected, frameCount, isPreview]);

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
        setMotionDetected(true);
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
        setMotionDetected(false);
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

  // Handle mouse events for region selection
  const handleMouseDown = (e) => {
    if (!isSelectingRegion) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setSelectionStart({ x, y });
    setSelectionEnd({ x, y });
  };

  const handleMouseMove = (e) => {
    if (!isSelectingRegion || !selectionStart) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setSelectionEnd({ x, y });
  };

  const handleMouseUp = () => {
    if (!isSelectingRegion || !selectionStart || !selectionEnd) {
      setIsSelectingRegion(false);
      return;
    }
    
    // Calculate selected region
    const region = {
      x: Math.min(selectionStart.x, selectionEnd.x),
      y: Math.min(selectionStart.y, selectionEnd.y),
      width: Math.abs(selectionEnd.x - selectionStart.x),
      height: Math.abs(selectionEnd.y - selectionStart.y)
    };
    
    // Only set if significant area selected
    if (region.width > 10 && region.height > 10) {
      setSelectedRegion(region);
      
      // Auto-zoom to selected region - fixed calculation
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Calculate the zoom level more safely
      const widthRatio = canvas.width / region.width;
      const heightRatio = canvas.height / region.height;
      
      // Use the smaller ratio to ensure the selection fits
      const newZoomLevel = Math.min(widthRatio, heightRatio) * 0.8; // 80% to give some margin
      
      // Cap zoom level to reasonable bounds
      const capped = Math.min(8, Math.max(1, newZoomLevel));
      setZoomLevel(capped);
      
      // Calculate center of selected region
      const centerX = region.x + (region.width / 2);
      const centerY = region.y + (region.height / 2);
      
      // Calculate canvas center
      const canvasCenterX = canvas.width / 2;
      const canvasCenterY = canvas.height / 2;
      
      // Set pan offset to center the selected region
      setPanOffset({
        x: (canvasCenterX - centerX) * (videoStats.width / canvas.width),
        y: (canvasCenterY - centerY) * (videoStats.height / canvas.height)
      });
    }
    
    setIsSelectingRegion(false);
    setSelectionStart(null);
    setSelectionEnd(null);
  };

  // Zoom functions
  const zoomIn = () => {
    setZoomLevel(prev => Math.min(prev * 1.2, 10)); // Max 10x zoom
  };

  const zoomOut = () => {
    setZoomLevel(prev => {
      const newZoom = prev / 1.2;
      if (newZoom < 1) {
        // Reset pan when zoomed all the way out
        setPanOffset({ x: 0, y: 0 });
        return 1;
      }
      return newZoom;
    });
  };

  const resetZoom = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    setSelectedRegion(null);
  };

  // Pan functions
  const handlePan = (direction) => {
    const panAmount = 50 / zoomLevel; // Pan less when zoomed in more
    
    switch (direction) {
      case 'up':
        setPanOffset(prev => ({ ...prev, y: prev.y - panAmount }));
        break;
      case 'down':
        setPanOffset(prev => ({ ...prev, y: prev.y + panAmount }));
        break;
      case 'left':
        setPanOffset(prev => ({ ...prev, x: prev.x - panAmount }));
        break;
      case 'right':
        setPanOffset(prev => ({ ...prev, x: prev.x + panAmount }));
        break;
      default:
        break;
    }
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
      setError('Recording failed: ' + err.message);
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
    setZoomLevel(preset.zoom);
    setPanOffset(preset.pan);
    setCurrentPreset(preset);
  };

  // Setup WebSocket connection and event listeners
  useEffect(() => {
    console.log(`Initializing camera ${cameraId} of type ${type}`, { ipAddress, streamConfig });
    
    const initCamera = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        if (type === 'webcam' || (!ipAddress && !streamConfig.url)) {
          console.log('Starting local webcam');
          await startWebcam();
        } else {
          console.log('Connecting to network camera', { ipAddress, streamConfig });
          await connectToNetworkCamera();
        }
      } catch (err) {
        console.error('Error initializing camera:', err);
        setError(`Failed to initialize camera: ${err.message}`);
        if (onError) {
          onError(err);
        }
      } finally {
        setIsLoading(false);
      }
    };
    
    initCamera();
    
    return () => {
      stopCamera();
    };
  }, [cameraId, type, ipAddress, JSON.stringify(streamConfig)]);

  // Get available cameras
  const getAvailableCameras = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(device => device.kind === 'videoinput');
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

  // Initialize camera based on type
  useEffect(() => {
    // Get available cameras on initial load
    getAvailableCameras();
    
    // Don't auto-start webcam in full view, let user click the button
    if (type === 'webcam' && !isPreview) {
      return;
    }
    
    // Auto-start for preview mode or network cameras
    if (isPreview || type !== 'webcam') {
      initializeCamera();
    }
    
    return () => {
      if (videoRef.current) {
        videoRef.current.onloadedmetadata = null;
        videoRef.current.onerror = null;
      }
      stopCamera();
    };
  }, [type, ipAddress, streamConfig, isPreview]);

  const initializeCamera = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      if (type === 'webcam') {
        await startWebcam();
      } else {
        await connectToNetworkCamera();
      }
    } catch (err) {
      console.error('Failed to initialize camera:', err);
      setError(`Failed to initialize camera: ${err.message}`);
      if (onError) onError(`Failed to initialize camera: ${err.message}`);
      
      // Fallback to webcam if available and not in preview mode
      if (!isPreview && availableCameras.length > 0) {
        console.log('Falling back to webcam');
        setIsUsingWebcam(true);
        await startWebcam().catch(e => {
          console.error('Webcam fallback also failed:', e);
          setError(`Camera connection failed. Webcam fallback also failed: ${e.message}`);
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Connect to network camera (IP, RTSP, ONVIF)
  const connectToNetworkCamera = async () => {
    try {
      console.log(`Connecting to camera ${cameraId}`, { ipAddress, streamConfig });
      
      if (!cameraId) {
        throw new Error('Camera ID is required');
      }
      
      // Clean up any existing connections
      if (ws.current) {
        ws.current.close();
      }
      
      // Connect to the WebSocket server
      const wsUrl = `ws://localhost:5000/api/cameras/${cameraId}/stream`;
      console.log(`Connecting to WebSocket: ${wsUrl}`);
      
      ws.current = webSocketService.connect(wsUrl);
      
      // Set up event listeners
      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          
          if (message.type === 'frame') {
            // Handle video frame
            if (videoRef.current) {
              videoRef.current.src = message.data;
              setIsCameraOn(true);
            }
          } else if (message.type === 'error') {
            console.error('Camera stream error:', message.error);
            setError(`Camera stream error: ${message.error}`);
          } else if (message.type === 'motion') {
            setMotionDetected(true);
            if (onMotionDetected) {
              onMotionDetected(message.data);
            }
            
            // Auto-clear motion detection after 2 seconds
            setTimeout(() => {
              setMotionDetected(false);
            }, 2000);
          } else if (message.type === 'anomaly') {
            setAnomalyAlert(message.data);
            setAlertVisible(true);
            
            // Auto-hide alert after 5 seconds
            setTimeout(() => {
              setAlertVisible(false);
            }, 5000);
          }
        } catch (err) {
          console.error('Error processing WebSocket message:', err);
        }
      };
      
      ws.current.onopen = () => {
        console.log(`WebSocket connection opened for camera ${cameraId}`);
        setWsConnected(true);
        setError(null);
      };
      
      ws.current.onclose = () => {
        console.log(`WebSocket connection closed for camera ${cameraId}`);
        setWsConnected(false);
        
        // Try to reconnect after a delay
        setTimeout(() => {
          if (reconnectAttempt < 5) {
            console.log(`Attempting to reconnect (${reconnectAttempt + 1}/5)`);
            setReconnectAttempt(prev => prev + 1);
            connectToNetworkCamera();
          } else {
            setError('Failed to connect to camera after multiple attempts');
          }
        }, 2000);
      };
      
      ws.current.onerror = (err) => {
        console.error(`WebSocket error for camera ${cameraId}:`, err);
        setError(`WebSocket error: ${err.message || 'Unknown error'}`);
      };
    } catch (err) {
      console.error('Error connecting to network camera:', err);
      setError(`Failed to connect to camera: ${err.message}`);
      throw err;
    }
  };

  // Start local webcam
  const startWebcam = async () => {
    try {
      const video = videoRef.current;
      if (!video) return;
      
      // Stop any existing stream
      if (video.srcObject) {
        const tracks = video.srcObject.getTracks();
        tracks.forEach(track => track.stop());
        video.srcObject = null;
      }
      
      // Get webcam stream
      const constraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        }
      };
      
      // If we have a selected camera device ID, use it
      if (selectedCamera) {
        constraints.video.deviceId = { exact: selectedCamera };
      }
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      
      // Handle video events
      video.onloadedmetadata = () => {
        console.log(`Webcam connected: ${video.videoWidth}x${video.videoHeight}`);
        setIsCameraOn(true);
        setIsUsingWebcam(true);
        
        // Start processing frames
        const id = requestAnimationFrame(processFrame);
        setFrameId(id);
      };
      
      // Start playing the video
      await video.play();
      
    } catch (err) {
      console.error('Error starting webcam:', err);
      setError(`Failed to start webcam: ${err.message}`);
      if (onError) onError(`Failed to start webcam: ${err.message}`);
      throw err;
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (frameId) {
      cancelAnimationFrame(frameId);
      setFrameId(null);
    }
    
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    
    setIsCameraOn(false);
  };

  // Toggle camera on/off
  const toggleCamera = async () => {
    if (isCameraOn) {
      stopCamera();
    } else {
      await initializeCamera();
    }
  };

  // Update video element visibility when debug mode changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.style.display = showVideoDebug ? 'block' : 'none';
    }
  }, [showVideoDebug]);

  // Cleanup function for component unmounting
  useEffect(() => {
    return () => {
      // Cleanup any resources
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
      stopCamera();
      // Cleanup the animation frame
      if (motionDetectionInterval.current) {
        clearInterval(motionDetectionInterval.current);
      }
      if (recordingInterval.current) {
        clearInterval(recordingInterval.current);
      }
      if (mediaRecorder.current && mediaRecorder.current.state !== 'inactive') {
        mediaRecorder.current.stop();
      }
    };
  }, []);

  // Determine if we should show "Refresh" or "Retry connection" based on camera type and status
  const getRetryButtonText = () => {
    if (type === 'ipcam' && isCameraOn) {
      return "Refresh";
    }
    return "Retry connection";
  };

  // Update the testViolenceDetection function to properly handle the response
  const testViolenceDetection = async () => {
    console.log('Test violence detection triggered');
    
    try {
      // Use deterministic parameter for reliable testing
      const response = await axios.get('/api/test-video?deterministic=true');
      
      console.log('Test response:', response.data);
      
      // Check if anomaly was detected in the test video
      if (response.data.anomaly_detected || 
          (response.data.results && response.data.results.some(r => r.is_anomaly))) {
        
        // Get the highest confidence result
        const results = response.data.results || [];
        const bestResult = results.reduce((best, current) => 
          current.confidence > best.confidence ? current : best, 
          { confidence: 0 }
        );
        
        // Set the alert states
        setMotionDetected(true);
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
            type: bestResult.type || 'violence'
          });
        }
        
        alert('Violence detected in test video! Check the anomaly alert for details.');
        
        // Hide alert after 10 seconds
        setTimeout(() => {
          setAlertVisible(false);
          setMotionDetected(false);
        }, 10000);
      } else {
        console.log('No violence detected in test video');
        alert('No violence detected in test video. The ML service may need to be checked.');
      }
    } catch (error) {
      console.error('Error testing violence detection:', error);
      alert('Error testing violence detection: ' + (error.response?.data?.error || error.message));
    }
  };

  return (
    <Box 
      ref={containerRef}
      sx={{ 
        position: 'relative', 
        width: '100%', 
        height: isPreview ? '100%' : '100%',
        overflow: 'hidden',
        backgroundColor: '#111'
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
          objectFit: 'cover',
          backgroundColor: '#222',
          cursor: isSelectingRegion ? 'crosshair' : 'default'
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />
      
      {/* Loading indicator */}
      {isLoading && (
        <Box sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: 'rgba(0,0,0,0.7)',
          zIndex: 20
        }}>
          <CircularProgress color="primary" />
          {!isPreview && (
            <Typography color="white" sx={{ ml: 2 }}>Loading camera...</Typography>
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
                onClick={zoomIn}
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
                onClick={zoomOut}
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
            
            <Tooltip title="Select Region to Zoom">
              <IconButton
                onClick={() => setIsSelectingRegion(!isSelectingRegion)}
                sx={{
                  backgroundColor: isSelectingRegion ? 'rgba(255,0,0,0.7)' : 'rgba(0,0,0,0.5)',
                  color: 'white',
                  '&:hover': { backgroundColor: 'rgba(0,0,0,0.7)' }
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
                  onClick={onFullscreenToggle}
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
          {showVideoDebug && (
            <Box sx={{
              position: 'absolute',
              bottom: 8,
              left: 120,
              backgroundColor: 'rgba(0, 0, 0, 0.7)',
              padding: 1,
              borderRadius: 1,
              color: 'white',
              fontSize: '0.75rem',
              zIndex: 15
            }}>
              <Typography variant="caption" component="div">
                Video: {videoStats.width}x{videoStats.height} | Ready: {videoStats.readyState}
              </Typography>
              <Typography variant="caption" component="div">
                Zoom: {zoomLevel.toFixed(1)}x | Pan: {panOffset.x.toFixed(0)}, {panOffset.y.toFixed(0)}
              </Typography>
              <Typography variant="caption" component="div">
                Cameras: {availableCameras.length} detected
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

      {/* Anomaly Alert Overlay - hidden in preview mode */}
      {alertVisible && anomalyAlert && !isPreview && (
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
              {new Date(anomalyAlert.timestamp).toLocaleTimeString()}
            </Typography>
          </Box>
        </Box>
      )}

      {/* Test Violence Detection button - hidden in preview mode */}
      {!isPreview && (
        <Box sx={{
          position: 'absolute',
          bottom: '20px',
          right: '20px',
          zIndex: 100
        }}>
          <Button
            variant="contained"
            color="error"
            onClick={testViolenceDetection}
            startIcon={<AlertIcon />}
            sx={{
              backgroundColor: 'rgba(255,0,0,0.7)',
              color: 'white',
              '&:hover': { backgroundColor: 'rgba(255,0,0,0.9)' }
            }}
          >
            Test Violence Detection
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
            onClick={initializeCamera}
            sx={{ mt: 1 }}
          >
            Retry Connection
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default WebcamProcessor;