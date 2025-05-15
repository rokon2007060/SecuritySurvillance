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
  streamConfig, 
  onError,
  onMotionDetected,
  onRecordingStart,
  onRecordingStop,
  isFullscreen = false,
  onFullscreenToggle,
  cameraLocation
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
    
    // Update canvas dimensions to match container
    const container = containerRef.current;
    if (container && (canvas.width !== container.clientWidth || canvas.height !== container.clientHeight)) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    }

    // Update video stats
    setVideoStats({
      width: video.videoWidth,
      height: video.videoHeight,
      readyState: video.readyState
    });

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Calculate zoom and pan parameters
    const zoomWidth = video.videoWidth / zoomLevel;
    const zoomHeight = video.videoHeight / zoomLevel;
    const zoomX = (video.videoWidth - zoomWidth) / 2 + panOffset.x;
    const zoomY = (video.videoHeight - zoomHeight) / 2 + panOffset.y;
    
    // Draw the zoomed and panned video frame
    ctx.drawImage(
      video,
      zoomX, zoomY, zoomWidth, zoomHeight, // source rectangle
      0, 0, canvas.width, canvas.height    // destination rectangle
    );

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
    if (isCameraOn && canvasRef.current && wsConnected) {
      // Implement better rate limiting - 4-5 FPS is ideal for ML processing
      if (frameCount % 8 === 0) {
        try {
          // Get frame data from canvas at reduced quality (0.5) to minimize data size
          const frameData = canvas.toDataURL('image/jpeg', 0.5);
          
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
          
          console.log('Sent frame to ML service for analysis', frameCount);
        } catch (error) {
          console.error('Error sending frame to ML service:', error);
        }
      }
      // Use the state setter function to update frameCount
      setFrameCount(prevCount => prevCount + 1);
    }

    const id = requestAnimationFrame(processFrame);
    setFrameId(id);
  }, [zoomLevel, panOffset, isSelectingRegion, selectionStart, selectionEnd, selectedRegion, cameraId, cameraLocation, isCameraOn, wsConnected]);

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
      
      // Auto-zoom to selected region
      const canvas = canvasRef.current;
      const zoomX = (region.x / canvas.width) * videoStats.width;
      const zoomY = (region.y / canvas.height) * videoStats.height;
      const zoomWidth = (region.width / canvas.width) * videoStats.width;
      
      // Calculate zoom level based on selected region
      const newZoomLevel = videoStats.width / zoomWidth;
      setZoomLevel(newZoomLevel);
      
      // Center on selected region
      setPanOffset({
        x: (videoStats.width / 2 - zoomX - zoomWidth / 2) * (newZoomLevel / zoomLevel),
        y: (videoStats.height / 2 - zoomY - zoomWidth / 2 * (region.height/region.width)) * (newZoomLevel / zoomLevel)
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
    // Initialize WebSocket connection
    webSocketService.connect();
    
    // Listen for messages from the server
    const messageListener = (message) => {
      // Handle anomaly detected messages
      if (message.type === 'anomaly_detected') {
        console.log('Anomaly detected:', message.data);
        
        // Set anomaly alert with data from ML service
        setAnomalyAlert({
          id: message.data.id,
          type: message.data.type || 'unknown',
          confidence: message.data.confidence || 0,
          severity: message.data.severityLevel || 'medium',
          boundingBox: message.data.boundingBox || null,
          timestamp: message.data.timestamp || new Date().toISOString(),
          eventType: message.data.eventType || 'unknown'
        });
        
        // Show alert and trigger callback if provided
        setAlertVisible(true);
        if (onMotionDetected) {
          onMotionDetected({
            type: 'anomaly',
            details: message.data
          });
        }
        
        // Auto-hide alert after 10 seconds
        setTimeout(() => {
          setAlertVisible(false);
        }, 10000);
      }
      // Handle camera info received confirmation
      else if (message.type === 'camera_info_received') {
        console.log('Camera info confirmed by server:', message.cameraId);
      }
      // Handle processing status updates
      else if (message.type === 'processing_status') {
        console.log('Processing status:', message.status, 'frames:', message.frames);
        
        // Update UI with buffer status
        if (message.status === 'buffering') {
          // Show buffering status if needed
          const percent = Math.round((message.frames / (message.maxFrames || 16)) * 100);
          console.log(`ML buffer filling: ${percent}%`);
        }
      }
      // Handle ML service errors
      else if (message.type === 'processing_error') {
        console.error('ML processing error:', message.error);
        setError(`ML processing error: ${message.error}`);
        
        // If too many errors, suggest refreshing
        if (message.errorCount > 3) {
          setError(`Multiple ML processing errors. Try refreshing or using a different camera.`);
        }
      }
      // Handle heartbeat acknowledgments
      else if (message.type === 'heartbeat_ack' || message.type === 'ping') {
        console.debug('Server heartbeat received');
        // Send pong if we got a ping
        if (message.type === 'ping') {
          webSocketService.send({ type: 'pong' });
        }
      }
    };
    
    // Add connection status listeners
    const openListener = () => {
      console.log('WebSocket connected');
      setWsConnected(true);
      
      // Send camera info when connection is established
      webSocketService.send({
        type: 'camera_info',
        cameraId: cameraId,
        cameraName: type === 'webcam' ? 'Webcam' : 'IP Camera',
        cameraLocation: cameraLocation || 'Unknown Location'
      });
    };
    
    const closeListener = () => {
      console.log('WebSocket disconnected');
      setWsConnected(false);
      // Increment reconnect attempts for UI feedback
      setReconnectAttempt(prev => prev + 1);
    };
    
    const errorListener = (error) => {
      console.error('WebSocket error:', error);
      setError('Connection error: ' + (error.message || 'Unknown error'));
    };
    
    // Register all listeners
    webSocketService.addListener('message', messageListener);
    webSocketService.addListener('open', openListener);
    webSocketService.addListener('close', closeListener);
    webSocketService.addListener('error', errorListener);
    
    // Cleanup function
    return () => {
      // Remove all listeners when component unmounts
      webSocketService.removeListener('message', messageListener);
      webSocketService.removeListener('open', openListener);
      webSocketService.removeListener('close', closeListener);
      webSocketService.removeListener('error', errorListener);
    };
  }, [cameraId, cameraLocation, type, onMotionDetected]);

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

  // Start webcam with enhanced error handling
  const startWebcam = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Get available cameras first if we don't have them
      if (availableCameras.length === 0) {
        const cameras = await getAvailableCameras();
        if (cameras.length === 0) {
          throw new Error('No cameras detected on your device');
        }
      }
      
      // Configure video constraints
      const constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 }
        }
      };
      
      // Use selected camera if available
      if (selectedCamera) {
        constraints.video.deviceId = { exact: selectedCamera };
      }
      
      // Get user media stream
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      if (videoRef.current) {
        // Stop any existing stream
        if (videoRef.current.srcObject) {
          const tracks = videoRef.current.srcObject.getTracks();
          tracks.forEach(track => track.stop());
        }
        
        // Set the new stream
        videoRef.current.srcObject = stream;
        videoRef.current.onerror = null;
        
        // Make sure video is visible during debugging
        videoRef.current.style.display = showVideoDebug ? 'block' : 'none';

        // Wait for the video to load
        await new Promise((resolve, reject) => {
          const handleVideoReady = () => {
            setIsCameraOn(true);
            setIsUsingWebcam(true);
            setIsLoading(false);
            resolve();
          };
          
          // Check if video already has metadata
          if (videoRef.current.readyState >= HTMLMediaElement.HAVE_METADATA) {
            handleVideoReady();
          } else {
            videoRef.current.onloadedmetadata = handleVideoReady;
          }
          
          videoRef.current.onerror = () => {
            reject(new Error('Webcam error'));
          };
          
          // Timeout if metadata doesn't load
          setTimeout(() => {
            reject(new Error('Webcam loading timeout'));
          }, 8000);
        });
        
        // Explicitly play the video
        try {
          await videoRef.current.play();
          // Start processing frames AFTER video is confirmed to be playing
          cancelAnimationFrame(frameId); // Cancel any existing frame processing
          processFrame(); // Start a new frame processing cycle
        } catch (playError) {
          throw new Error(`Failed to play video: ${playError.message}`);
        }
      }
    } catch (err) {
      console.error('Error accessing webcam:', err);
      const errorMessage = err.name === 'NotAllowedError' 
        ? 'Camera access denied. Please allow camera access in your browser settings.'
        : `Camera error: ${err.message}`;
      
      setError(errorMessage);
      setIsLoading(false);
      
      // Notify parent component of the error
      if (onError) {
        onError(errorMessage);
      }
      
      stopWebcam();
    }
  };

  // Stop webcam and clean up resources
  const stopWebcam = () => {
    if (frameId) {
      cancelAnimationFrame(frameId);
      setFrameId(null);
    }
    
    if (videoRef.current) {
      if (videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      videoRef.current.pause();
    }
    
    // Clear the canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    
    setIsCameraOn(false);
    setIsUsingWebcam(false);
  };

  // Toggle webcam on/off
  const toggleWebcam = () => {
    if (isCameraOn) {
      stopWebcam();
    } else {
      startWebcam();
    }
  };

  // Retry camera connection - always retry the current type
  const retryCamera = () => {
    stopWebcam();
    
    // Clear any existing errors
    setError(null);
    
    // Always retry the current specified type
    if (type === 'webcam') {
      startWebcam();
    } else {
      loadIPCamera();
    }
  };

  // Toggle debug mode
  const toggleDebugMode = () => {
    setShowVideoDebug(!showVideoDebug);
    if (videoRef.current) {
      videoRef.current.style.display = !showVideoDebug ? 'block' : 'none';
    }
  };

  // Load IP camera with improved MJPEG handling
  const loadIPCamera = async () => {
    try {
      setIsLoading(true);
      setError(null);

      if (!ipAddress) throw new Error('No IP camera address provided');
      
      console.log('Attempting to connect to IP camera:', ipAddress);
      
      // Check if this is an MJPEG stream based on URL or known patterns
      const isMjpegStream = ipAddress.includes('mjpeg') || 
                           ipAddress.includes('video') ||
                           ipAddress.includes('8080');
      
      if (isMjpegStream) {
        console.log('Detected MJPEG stream');
        
        // For MJPEG streams, we'll use an img element approach first
        const imgElement = document.createElement('img');
        
        // Create a promise to check if the image loads
        const imgLoadPromise = new Promise((resolve, reject) => {
          imgElement.onload = () => {
            console.log('MJPEG image loaded successfully');
            resolve(true);
          };
          
          imgElement.onerror = (error) => {
            console.error('MJPEG image failed to load', error);
            reject(new Error('Failed to load MJPEG stream'));
          };
          
          // Set timeout for the image load attempt
          setTimeout(() => {
            reject(new Error('MJPEG stream loading timeout'));
          }, 5000);
        });
        
        // Set the source to initiate loading
        imgElement.src = ipAddress;
        
        try {
          // Wait for the image to attempt loading
          await imgLoadPromise;
          
          // If we get here, the MJPEG stream is accessible via img tag
          // Use the direct MJPEG approach for rendering on canvas
          if (canvasRef.current && videoRef.current) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            
            // Clean up any existing video streams
            if (videoRef.current.srcObject) {
              const tracks = videoRef.current.srcObject.getTracks();
              tracks.forEach(track => track.stop());
              videoRef.current.srcObject = null;
            }
            
            // Set up canvas dimensions based on container
            const containerWidth = canvas.clientWidth;
            const containerHeight = canvas.clientHeight;
            canvas.width = containerWidth;
            canvas.height = containerHeight;
            
            // Create the image that will display the MJPEG stream
            const streamImg = new Image();
            
            // Set cross-origin to allow processing when needed
            streamImg.crossOrigin = "anonymous";
            
            // Draw function that will keep updating as new frames arrive
            const drawMjpegFrame = () => {
              // Clear canvas
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              
              // Draw the current frame
              if (streamImg.complete && streamImg.naturalWidth > 0) {
                ctx.drawImage(streamImg, 0, 0, canvas.width, canvas.height);
                
                try {
                  // Process image data for grayscale effect
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const data = imageData.data;
                  
                  // Example: Convert to grayscale
                  for (let i = 0; i < data.length; i += 4) {
                    const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                    data[i] = avg;     // red
                    data[i + 1] = avg; // green
                    data[i + 2] = avg; // blue
                  }
                  ctx.putImageData(imageData, 0, 0);
                } catch (err) {
                  console.error('Error processing MJPEG frame:', err);
                }
              }
              
              // Request next frame
              const id = requestAnimationFrame(drawMjpegFrame);
              setFrameId(id);
            };
            
            // Force image reload on each animation frame to get fresh frames
            streamImg.onload = () => {
              // Once image loaded once successfully, start animation
              if (!isCameraOn) {
                setIsCameraOn(true);
                setIsUsingWebcam(false);
                setIsLoading(false);
                // Start the animation loop
                drawMjpegFrame();
              }
            };
            
            streamImg.onerror = (err) => {
              console.error('Error loading MJPEG frame:', err);
              if (!isCameraOn) {
                setError('Failed to load IP camera feed');
                setIsLoading(false);
              }
            };
            
            // Start loading the stream
            streamImg.src = ipAddress + '?_=' + Date.now();
            
            // Refresh the MJPEG source periodically to get new frames
            const streamRefresher = setInterval(() => {
              if (streamImg && isCameraOn) {
                // Add timestamp to prevent caching
                streamImg.src = ipAddress + '?_=' + Date.now();
              } else {
                clearInterval(streamRefresher);
              }
            }, 100); // Refresh rate for frames
            
            // Clean up interval on component unmount
            return () => {
              clearInterval(streamRefresher);
              cancelAnimationFrame(frameId);
            };
          }
        } catch (mjpegError) {
          console.error('Error connecting to MJPEG stream:', mjpegError);
          
          // Try fallback to standard HTTP stream before giving up
          try {
            console.log('MJPEG connection failed, trying standard HTTP stream...');
            const testVideo = document.createElement('video');
            testVideo.muted = true;
            testVideo.playsInline = true;
            testVideo.src = ipAddress;
            
            await new Promise((resolve, reject) => {
              testVideo.onloadedmetadata = () => {
                testVideo.remove();
                resolve();
              };
              testVideo.onerror = () => {
                testVideo.remove();
                reject(new Error('Failed to load as standard HTTP stream'));
              };
              setTimeout(() => {
                testVideo.remove();
                reject(new Error('Stream loading timeout'));
              }, 5000);
            });
            
            // If we reach here, standard HTTP stream works
            console.log('Standard HTTP stream connected successfully');
            // ...existing HTTP stream setup code...
          } catch (httpError) {
            console.error('All stream connection attempts failed:', httpError);
            
            // Auto-switch to webcam as fallback
            console.log('Automatically switching to webcam as fallback');
            setError('IP camera unavailable. Switching to webcam...');
            setTimeout(() => {
              startWebcam();
            }, 1500);
            return;
          }
        }
      } else {
        // Non-MJPEG standard approach
        // ...existing code...
      }
    } catch (err) {
      console.error('Error initializing IP camera:', err);
      setError('IP camera unavailable. Click the camera icon to use webcam instead.');
      setIsLoading(false);
      
      // Notify parent of error
      if (onError) {
        onError('IP camera unavailable');
      }
      
      // Auto-switch to webcam after short delay
      setTimeout(() => {
        startWebcam();
      }, 1500);
    }
  };

  // Initialize component based on camera type
  useEffect(() => {
    // Get available cameras on initial load
    getAvailableCameras();
    
    if (type === 'webcam') {
      // Don't auto-start webcam, let user click the button
      return;
    }
    
    loadIPCamera();
    
    return () => {
      if (videoRef.current) {
        videoRef.current.onloadedmetadata = null;
        videoRef.current.onerror = null;
      }
      stopWebcam();
    };
  }, [type, ipAddress, streamConfig]);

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
      stopWebcam();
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
        height: '100%',
        overflow: 'hidden'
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
          <Typography color="white" sx={{ ml: 2 }}>Loading camera...</Typography>
        </Box>
      )}
      
      {/* Motion detection indicator */}
      {motionDetected && (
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
      {isRecording && (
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
      
      {/* PTZ Controls */}
      {showPTZControls && (
        <Box sx={{
          position: 'absolute',
          bottom: 120,
          left: 8,
          backgroundColor: 'rgba(0,0,0,0.7)',
          padding: 1,
          borderRadius: 1,
          zIndex: 15
        }}>
          <Typography variant="caption" color="white" sx={{ mb: 1, display: 'block' }}>
            Pan Controls
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <IconButton onClick={() => handlePan('up')} size="small" sx={{ color: 'white' }}>
              ↑
            </IconButton>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton onClick={() => handlePan('left')} size="small" sx={{ color: 'white' }}>
                ←
              </IconButton>
              <IconButton onClick={() => handlePan('right')} size="small" sx={{ color: 'white' }}>
                →
              </IconButton>
            </Box>
            <IconButton onClick={() => handlePan('down')} size="small" sx={{ color: 'white' }}>
              ↓
            </IconButton>
          </Box>
          
          <Typography variant="caption" color="white" sx={{ mt: 2, mb: 1, display: 'block' }}>
            Zoom Level
          </Typography>
          <Slider
            value={zoomLevel}
            onChange={(e, value) => setZoomLevel(value)}
            min={1}
            max={10}
            step={0.1}
            sx={{ width: 100, color: 'white' }}
          />
          
          <Typography variant="caption" color="white" sx={{ mt: 2, mb: 1, display: 'block' }}>
            Presets
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', maxWidth: 200 }}>
            {ptzPresets.map(preset => (
              <Button
                key={preset.id}
                variant={currentPreset?.id === preset.id ? 'contained' : 'outlined'}
                size="small"
                onClick={() => recallPreset(preset)}
                sx={{ color: 'white', borderColor: 'white' }}
              >
                {preset.name}
              </Button>
            ))}
            <Button
              variant="outlined"
              size="small"
              onClick={() => {
                const name = prompt('Enter preset name:');
                if (name) savePreset(name);
              }}
              sx={{ color: 'white', borderColor: 'white' }}
            >
              Add New Preset
            </Button>
          </Box>
        </Box>
      )}
      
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
                onClick={toggleWebcam}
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
      
      {/* Settings Dialog */}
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

      {/* Connection status indicator */}
      {wsConnected ? (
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
      )}

      {/* Anomaly Alert Overlay */}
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
              {new Date(anomalyAlert.timestamp).toLocaleTimeString()}
            </Typography>
          </Box>
        </Box>
      )}

      {/* Test Violence Detection button */}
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
    </Box>
  );
};

export default WebcamProcessor;