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
  ListItemSecondaryAction,
  Tabs,
  Tab,
  Paper,
  Snackbar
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
  Info,
  Download,
  Delete,
  Schedule,
  AutoMode,
  CheckCircle,
  Warning,
  Error,
  SignalCellularConnectedNoInternet0Bar,
  SignalCellularConnectedNoInternet4Bar
} from '@mui/icons-material';
import axios from 'axios';
import EnhancedPlaybackPlayer from './EnhancedPlaybackPlayer';

/**
 * Professional Camera Playback Component
 * 
 * Provides enterprise-grade playback functionality for camera recordings with:
 * - Multi-threaded automated recording status display
 * - Professional offline detection and "No content available" handling
 * - Enhanced video player with advanced controls
 * - Recording session management with conflict prevention
 * - Playback history with offline period filtering
 * - Automatic recording for all cameras (no manual controls needed)
 * - Professional timeline view with offline periods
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
  const [tabValue, setTabValue] = useState(0);
  const [filterDate, setFilterDate] = useState(null);
  const [autoRecording, setAutoRecording] = useState(true);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [offlinePeriods, setOfflinePeriods] = useState([]);
  const [isCurrentlyOffline, setIsCurrentlyOffline] = useState(false);
  const [playbackInfo, setPlaybackInfo] = useState(null);
  const [continuousRecordingInfo, setContinuousRecordingInfo] = useState(null); // NEW: Continuous recording info

  // Load camera recording status and history
  useEffect(() => {
    loadCameraData();
    
    // Set up refresh interval for real-time updates (less frequent)
    const interval = setInterval(loadCameraData, 30000); // Refresh every 30 seconds instead of 5
    setRefreshInterval(interval);

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [cameraId]);

  const loadCameraData = async () => {
    try {
      setLoading(true);
      
      // Get recording session status
      const sessionResponse = await axios.get(`/api/real-time-recordings/camera/${cameraId}/session`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (sessionResponse.data.success && sessionResponse.data.data) {
        setRecordingSession(sessionResponse.data.data);
        setIsRecording(sessionResponse.data.data.isRecording || false);
      } else {
        setRecordingSession(null);
        setIsRecording(false);
      }

      // Get recordings history
      const recordingsResponse = await axios.get(`/api/recordings/camera/${cameraId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (recordingsResponse.data.success) {
        // Ensure recordings is always an array
        const recordingsData = recordingsResponse.data.data;
        setRecordings(Array.isArray(recordingsData) ? recordingsData : []);
      } else {
        setRecordings([]);
      }

      // Get offline periods
      const offlineResponse = await axios.get(`/api/recordings/offline-periods/${cameraId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (offlineResponse.data.success) {
        setOfflinePeriods(offlineResponse.data.data.offlinePeriods);
        setIsCurrentlyOffline(offlineResponse.data.data.isCurrentlyOffline);
      }

      // Get professional playback info
      const playbackResponse = await axios.get(`/api/recordings/playback/${cameraId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (playbackResponse.data.success) {
        setPlaybackInfo(playbackResponse.data.data.playbackInfo);
      }

      // NEW: Get continuous recording info
      try {
        const continuousResponse = await axios.get(`/api/recordings/camera/${cameraId}/continuous/info`, {
          headers: { 'x-auth-token': localStorage.getItem('token') }
        });
        
        if (continuousResponse.data.success) {
          setContinuousRecordingInfo(continuousResponse.data.data);
        }
      } catch (error) {
        console.log('No continuous recording available yet');
        setContinuousRecordingInfo(null);
      }

      setError(null);
    } catch (error) {
      console.error('Error loading camera data:', error);
      setError('Failed to load camera data');
    } finally {
      setLoading(false);
    }
  };

  const handlePlayRecording = async (recording) => {
    try {
      setSelectedRecording(recording);
      setShowPlaybackDialog(true);
      
      // Get detailed playback info for this recording
      const playbackResponse = await axios.get(`/api/recordings/playback/${cameraId}`, {
        params: {
          startTime: recording.startTime,
          endTime: recording.endTime
        },
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      if (playbackResponse.data.success) {
        const info = playbackResponse.data.data.playbackInfo;
        
        if (!info.available) {
          setSnackbar({
            open: true,
            message: info.message || 'No content available for this time period',
            severity: 'warning'
          });
          return;
        }
        
        if (info.hasOfflinePeriods) {
          setSnackbar({
            open: true,
            message: 'Content available with offline periods detected',
            severity: 'info'
          });
        }
      }
    } catch (error) {
      console.error('Error playing recording:', error);
      setSnackbar({
        open: true,
        message: 'Error playing recording',
        severity: 'error'
      });
    }
  };

  const handleDeleteRecording = async (recordingId) => {
    try {
      await axios.delete(`/api/recordings/${recordingId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });

      setSnackbar({
        open: true,
        message: 'Recording deleted successfully',
        severity: 'success'
      });
      
      loadCameraData(); // Refresh the list
    } catch (error) {
      console.error('Error deleting recording:', error);
      setSnackbar({
        open: true,
        message: 'Error deleting recording',
        severity: 'error'
      });
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '00:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  // NEW: Handle continuous playback
  const handleContinuousPlayback = () => {
    setSelectedRecording({ _id: 'continuous', isContinuous: true });
    setShowPlaybackDialog(true);
  };

  // Render offline period timeline
  const renderOfflineTimeline = () => {
    if (offlinePeriods.length === 0) {
    return (
        <Box textAlign="center" py={3}>
          <SignalCellularConnectedNoInternet4Bar color="success" sx={{ fontSize: 48, mb: 2 }} />
          <Typography variant="h6" color="success.main">
            No Offline Periods
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Camera has been online throughout the recording period
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
        {offlinePeriods.map((period, index) => (
          <Box key={index} display="flex" alignItems="center" mb={1}>
            <Typography variant="body2" color="textSecondary" sx={{ minWidth: '120px' }}>
              {formatDate(period.startTime)}
            </Typography>
            <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
            <SignalCellularConnectedNoInternet0Bar color="error" sx={{ fontSize: 20 }} />
            <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
            <Typography variant="body2" color="textSecondary">
              {period.endTime ? 
                `Duration: ${formatDuration((new Date(period.endTime) - new Date(period.startTime)) / 1000)}` :
                'Currently offline'
              }
        </Typography>
        </Box>
        ))}
      </Box>
    );
  };

  // Render professional status card
  const renderStatusCard = () => (
    <Card sx={{ mb: 3 }}>
        <CardContent>
        <Box display="flex" alignItems="center" gap={2} mb={2}>
          <Box display="flex" alignItems="center" gap={1}>
            <AutoMode color="primary" />
              <Typography variant="h6">
              Professional Continuous Recording Status
              </Typography>
            </Box>
            <Chip 
            label={isRecording ? 'Recording Active' : 'Recording Stopped'}
            color={isRecording ? 'success' : 'default'}
              variant={isRecording ? 'filled' : 'outlined'}
            icon={isRecording ? <CheckCircle /> : <Warning />}
          />
          {isCurrentlyOffline && (
            <Chip
              label="Currently Offline"
              color="error"
              variant="filled"
              icon={<SignalCellularConnectedNoInternet0Bar />}
            />
          )}
          {continuousRecordingInfo && (
            <Chip
              label="Continuous Available"
              color="info"
              variant="filled"
              icon={<PlaylistPlay />}
            />
          )}
          </Box>

        <Alert severity="info" sx={{ mb: 2 }}>
          <Typography variant="body2">
            <strong>Professional Continuous Recording System:</strong> This camera is configured for true 24/7 continuous recording with file rotation and seamless playback.
          </Typography>
        </Alert>

          {recordingSession && (
            <Box mt={2}>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                  Session Started
                  </Typography>
                  <Typography variant="body2">
                    {recordingSession.startTime ? formatDate(recordingSession.startTime) : 'Not started'}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                  Current Duration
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
              <Grid item xs={6} sm={3}>
                <Typography variant="caption" color="textSecondary">
                  Offline Periods
                </Typography>
                <Typography variant="body2">
                  {offlinePeriods.length}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}

          {/* NEW: Continuous recording info */}
          {continuousRecordingInfo && (
            <Box mt={2}>
              <Typography variant="subtitle2" gutterBottom>
                Continuous Recording Information
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    File Size
                  </Typography>
                  <Typography variant="body2">
                    {continuousRecordingInfo.recording.fileStats?.sizeString || 'Unknown'}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Rotations
                  </Typography>
                  <Typography variant="body2">
                    {continuousRecordingInfo.recording.rotationCount}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Status
                  </Typography>
                  <Typography variant="body2">
                    {continuousRecordingInfo.recording.status}
                  </Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="textSecondary">
                    Modified
                  </Typography>
                  <Typography variant="body2">
                    {continuousRecordingInfo.recording.fileStats?.modified ? 
                      formatDate(continuousRecordingInfo.recording.fileStats.modified) : 'Unknown'
                    }
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}

          <Box mt={2} display="flex" gap={1}>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={loadCameraData}
            >
            Refresh Status
          </Button>
          {continuousRecordingInfo && (
            <Button
              variant="contained"
              startIcon={<PlaylistPlay />}
              onClick={handleContinuousPlayback}
              color="primary"
            >
              Play Continuous
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<Info />}
            onClick={() => setSnackbar({
              open: true,
              message: 'Professional continuous recording system with file rotation and seamless playback is active.',
              severity: 'info'
            })}
          >
            System Info
            </Button>
          </Box>
        </CardContent>
      </Card>
  );

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
        <Box textAlign="center">
          <LinearProgress sx={{ width: 200, mb: 2 }} />
          <Typography variant="body2" color="textSecondary">
            Loading playback data...
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {renderStatusCard()}

      {/* Recordings List */}
      <Card>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">
              Available Recordings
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
              No recordings available yet. The automated recording system will create recordings as the camera operates.
            </Typography>
          ) : (
            <List>
              {recordings.slice(0, 10).map((recording) => (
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
                        {recording.metadata?.motionDetected && (
                          <Chip 
                            size="small" 
                            label="Motion Detected" 
                            color="warning" 
                            sx={{ mt: 0.5 }}
                          />
                        )}
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Box display="flex" gap={1}>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PlayArrow />}
                      onClick={() => handlePlayRecording(recording)}
                    >
                      Play
                    </Button>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDeleteRecording(recording._id)}
                      >
                        <Delete />
                      </IconButton>
                    </Box>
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
              {selectedRecording?.isContinuous ? 
                'Continuous Recording Playback' : 
                `Playback: ${selectedRecording && formatDate(selectedRecording.startTime)}`
              }
            </Typography>
            <IconButton onClick={() => setShowPlaybackDialog(false)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedRecording && (
            <EnhancedPlaybackPlayer
              recordingId={selectedRecording.isContinuous ? null : selectedRecording._id}
              cameraId={cameraId}
              width="100%"
              height="70vh"
              autoPlay={true}
              showControls={true}
              enableKeyboardShortcuts={true}
              isContinuous={selectedRecording.isContinuous || false}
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
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              Recording History - {cameraName}
            </Typography>
            <IconButton onClick={() => setShowHistoryDialog(false)}>
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Tabs value={tabValue} onChange={handleTabChange} sx={{ mb: 2 }}>
            <Tab label="Recordings" />
            <Tab label="Offline Periods" />
            <Tab label="System Status" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Box>
              <Typography variant="h6" gutterBottom>
                All Recordings ({recordings.length})
              </Typography>
          {recordings.length === 0 ? (
            <Typography variant="body2" color="textSecondary" align="center" py={3}>
                  No recordings found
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
                              Status: {recording.status}
                        </Typography>
                            {recording.metadata?.motionDetected && (
                              <Chip 
                                size="small" 
                                label="Motion Detected" 
                                color="warning" 
                                sx={{ mt: 0.5 }}
                              />
                            )}
                            {recording.metadata?.anomalyDetected && (
                              <Chip 
                                size="small" 
                                label="Anomaly Detected" 
                                color="error" 
                                sx={{ mt: 0.5 }}
                              />
                            )}
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                        <Box display="flex" gap={1}>
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<PlayArrow />}
                            onClick={() => handlePlayRecording(recording)}
                    >
                      Play
                    </Button>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteRecording(recording._id)}
                          >
                            <Delete />
                          </IconButton>
                        </Box>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>
          )}
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <Box>
              <Typography variant="h6" gutterBottom>
                Offline Periods ({offlinePeriods.length})
              </Typography>
              <Alert severity="info" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  Offline periods indicate when the camera was not recording or accessible. 
                  During these periods, "No content available" will be shown in playback.
                </Typography>
              </Alert>
              {renderOfflineTimeline()}
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <Box>
              <Typography variant="h6" gutterBottom>
                System Status
              </Typography>
              
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Recording Status
                      </Typography>
                      <Box display="flex" alignItems="center" gap={1} mb={1}>
                        <Chip
                          label={isRecording ? 'Active' : 'Stopped'}
                          color={isRecording ? 'success' : 'default'}
                          size="small"
                        />
                        {isCurrentlyOffline && (
                          <Chip
                            label="Offline"
                            color="error"
                            size="small"
                            icon={<SignalCellularConnectedNoInternet0Bar />}
                          />
                        )}
                      </Box>
                      {recordingSession && (
                        <Box>
                          <Typography variant="body2">
                            <strong>Session Start:</strong> {recordingSession.startTime ? formatDate(recordingSession.startTime) : 'Not started'}
                          </Typography>
                          <Typography variant="body2">
                            <strong>Duration:</strong> {recordingSession.startTime ? formatDuration((Date.now() - new Date(recordingSession.startTime).getTime()) / 1000) : '00:00'}
                          </Typography>
                          <Typography variant="body2">
                            <strong>Thread ID:</strong> {recordingSession.threadId || 'N/A'}
                          </Typography>
                        </Box>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
                
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Statistics
                      </Typography>
                      <Typography variant="body2">
                        <strong>Total Recordings:</strong> {recordings.length}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Offline Periods:</strong> {offlinePeriods.length}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Currently Offline:</strong> {isCurrentlyOffline ? 'Yes' : 'No'}
                      </Typography>
                      {playbackInfo && (
                        <Typography variant="body2">
                          <strong>Content Available:</strong> {playbackInfo.available ? 'Yes' : 'No'}
                        </Typography>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </Box>
          </TabPanel>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHistoryDialog(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// TabPanel component
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`playback-tabpanel-${index}`}
      aria-labelledby={`playback-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

export default CameraPlayback; 