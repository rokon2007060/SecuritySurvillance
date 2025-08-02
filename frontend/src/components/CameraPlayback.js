import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  IconButton,
  Chip,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
  Alert,
  LinearProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction
} from '@mui/material';
import {
  PlayArrow,
  Pause,
  Stop,
  FiberManualRecord,
  Videocam,
  VideocamOff,
  Settings,
  History,
  PlaylistPlay,
  AccessTime,
  Storage,
  Speed,
  Fullscreen,
  Close,
  Refresh,
  Info
} from '@mui/icons-material';
import axios from 'axios';
import EnhancedVideoPlayer from './EnhancedVideoPlayer';

/**
 * Camera Playback Component
 * 
 * Provides playback functionality for camera recordings with:
 * - Real-time recording status
 * - Enhanced video player with advanced controls
 * - Recording session management
 * - Playback history
 */
const CameraPlayback = ({ cameraId, cameraName, onClose }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSession, setRecordingSession] = useState(null);
  const [recordings, setRecordings] = useState([]);
  const [selectedRecording, setSelectedRecording] = useState(null);
  const [showPlaybackDialog, setShowPlaybackDialog] = useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshInterval, setRefreshInterval] = useState(null);

  // Load camera recording status and history
  useEffect(() => {
    loadCameraData();
    
    // Set up refresh interval for real-time updates
    const interval = setInterval(loadCameraData, 5000); // Refresh every 5 seconds
    setRefreshInterval(interval);

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [cameraId]);

  const loadCameraData = async () => {
    try {
      setLoading(true);
      
      // Load recording session status
      const sessionResponse = await axios.get(`/api/real-time-recordings/camera/${cameraId}/session`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (sessionResponse.data.success) {
        setRecordingSession(sessionResponse.data.data);
        setIsRecording(sessionResponse.data.data?.isRecording || false);
      } else {
        setIsRecording(false);
        setRecordingSession(null);
      }

      // Load recent recordings
      const recordingsResponse = await axios.get(`/api/recordings/camera/${cameraId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') },
        params: { limit: 10, status: 'available' }
      });

      if (recordingsResponse.data.success) {
        setRecordings(recordingsResponse.data.data.recordings || []);
      }

      setError(null);
    } catch (err) {
      console.error('Error loading camera data:', err);
      setError(err.response?.data?.message || 'Error loading camera data');
    } finally {
      setLoading(false);
    }
  };

  // Start recording
  const handleStartRecording = async () => {
    try {
      const response = await axios.post(`/api/real-time-recordings/camera/${cameraId}/start`, {}, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setIsRecording(true);
        await loadCameraData(); // Refresh data
      }
    } catch (err) {
      console.error('Error starting recording:', err);
      setError(err.response?.data?.message || 'Error starting recording');
    }
  };

  // Stop recording
  const handleStopRecording = async () => {
    try {
      const response = await axios.post(`/api/real-time-recordings/camera/${cameraId}/stop`, {}, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (response.data.success) {
        setIsRecording(false);
        await loadCameraData(); // Refresh data
      }
    } catch (err) {
      console.error('Error stopping recording:', err);
      setError(err.response?.data?.message || 'Error stopping recording');
    }
  };

  // Play recording
  const handlePlayRecording = (recording) => {
    setSelectedRecording(recording);
    setShowPlaybackDialog(true);
  };

  // Format duration
  const formatDuration = (seconds) => {
    if (!seconds) return '00:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Format date
  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString();
    } catch (e) {
      return dateString;
    }
  };

  // Format file size
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return (
      <Box p={3}>
        <LinearProgress />
        <Typography variant="body2" sx={{ mt: 1 }}>
          Loading camera data...
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">
          Camera Playback: {cameraName}
        </Typography>
        <Box>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
      </Box>

      {/* Error Display */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Recording Status */}
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Box display="flex" alignItems="center">
              <FiberManualRecord 
                sx={{ 
                  color: isRecording ? 'error.main' : 'grey.500',
                  mr: 1,
                  animation: isRecording ? 'pulse 1s infinite' : 'none',
                  '@keyframes pulse': {
                    '0%': { opacity: 1 },
                    '50%': { opacity: 0.5 },
                    '100%': { opacity: 1 }
                  }
                }} 
              />
              <Typography variant="h6">
                Recording Status
              </Typography>
            </Box>
            <Chip 
              label={isRecording ? 'Recording' : 'Not Recording'} 
              color={isRecording ? 'error' : 'default'}
              variant={isRecording ? 'filled' : 'outlined'}
            />
          </Box>

          {recordingSession && (
            <Box mt={2}>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Started
                  </Typography>
                  <Typography variant="body2">
                    {formatDate(recordingSession.startTime)}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Segments
                  </Typography>
                  <Typography variant="body2">
                    {recordingSession.segmentsCount || 0}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Duration
                  </Typography>
                  <Typography variant="body2">
                    {recordingSession.startTime ? 
                      formatDuration((Date.now() - new Date(recordingSession.startTime).getTime()) / 1000) : 
                      '00:00'
                    }
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Status
                  </Typography>
                  <Typography variant="body2">
                    {recordingSession.isRecording ? 'Active' : 'Stopped'}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}

          <Box mt={2} display="flex" gap={1}>
            <Button
              variant="contained"
              color="error"
              startIcon={<FiberManualRecord />}
              onClick={handleStartRecording}
              disabled={isRecording}
            >
              Start Recording
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<Stop />}
              onClick={handleStopRecording}
              disabled={!isRecording}
            >
              Stop Recording
            </Button>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={loadCameraData}
            >
              Refresh
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Recent Recordings */}
      <Card>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">
              Recent Recordings
            </Typography>
            <Button
              variant="outlined"
              size="small"
              startIcon={<History />}
              onClick={() => setShowHistoryDialog(true)}
            >
              View All
            </Button>
          </Box>

          {recordings.length === 0 ? (
            <Typography variant="body2" color="textSecondary" align="center" py={3}>
              No recordings available
            </Typography>
          ) : (
            <List>
              {recordings.slice(0, 5).map((recording) => (
                <ListItem key={recording._id} divider>
                  <ListItemIcon>
                    <Videocam color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={formatDate(recording.startTime)}
                    secondary={
                      <Box>
                        <Typography variant="caption" display="block">
                          Duration: {formatDuration(recording.duration)}
                        </Typography>
                        <Typography variant="caption" display="block">
                          Size: {formatFileSize(recording.size)}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PlayArrow />}
                      onClick={() => handlePlayRecording(recording)}
                    >
                      Play
                    </Button>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      {/* Playback Dialog */}
      <Dialog
        open={showPlaybackDialog}
        onClose={() => setShowPlaybackDialog(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              Playback: {selectedRecording?.cameraId?.name || cameraName}
            </Typography>
            <IconButton onClick={() => setShowPlaybackDialog(false)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 0 }}>
          {selectedRecording && (
            <EnhancedVideoPlayer
              recordingId={selectedRecording._id}
              cameraId={cameraId}
              width="100%"
              height="70vh"
              autoPlay={true}
              showControls={true}
              enableKeyboardShortcuts={true}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowPlaybackDialog(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* History Dialog */}
      <Dialog
        open={showHistoryDialog}
        onClose={() => setShowHistoryDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              Recording History: {cameraName}
            </Typography>
            <IconButton onClick={() => setShowHistoryDialog(false)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {recordings.length === 0 ? (
            <Typography variant="body2" color="textSecondary" align="center" py={3}>
              No recordings available
            </Typography>
          ) : (
            <List>
              {recordings.map((recording) => (
                <ListItem key={recording._id} divider>
                  <ListItemIcon>
                    <Videocam color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={formatDate(recording.startTime)}
                    secondary={
                      <Box>
                        <Typography variant="caption" display="block">
                          Duration: {formatDuration(recording.duration)}
                        </Typography>
                        <Typography variant="caption" display="block">
                          Size: {formatFileSize(recording.size)}
                        </Typography>
                        <Typography variant="caption" display="block">
                          Resolution: {recording.resolution?.width}x{recording.resolution?.height}
                        </Typography>
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PlayArrow />}
                      onClick={() => {
                        handlePlayRecording(recording);
                        setShowHistoryDialog(false);
                      }}
                    >
                      Play
                    </Button>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHistoryDialog(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CameraPlayback; 