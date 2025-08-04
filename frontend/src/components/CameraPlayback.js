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
  Snackbar,
  CircularProgress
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
  CalendarToday,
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
      
      if (sessionResponse.data.success) {
        setRecordingSession(sessionResponse.data.data);
        setIsRecording(sessionResponse.data.data.isRecording);
      }

      // Get recordings history
      const recordingsResponse = await axios.get(`/api/recordings/camera/${cameraId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      
      if (recordingsResponse.data.success) {
        setRecordings(recordingsResponse.data.data);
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

  // Render offline period timeline
  const renderOfflineTimeline = () => {
    if (offlinePeriods.length === 0) {
      return (
        <Box textAlign="center" py={3}>
          <SignalCellularConnectedNoInternet4Bar 
            sx={{ 
              fontSize: 48, 
              mb: 2,
              color: 'success.main'
            }} 
          />
          <Typography variant="h6" color="success.main" sx={{ fontWeight: 600 }}>
            No Offline Periods
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Camera has been online throughout the recording period
          </Typography>
        </Box>
      );
    }

    return (
      <Box sx={{ p: 0 }}>
        {offlinePeriods.map((period, index) => (
          <Box key={index} sx={{ 
            display: 'flex', 
            alignItems: 'flex-start', 
            mb: 3,
            position: 'relative'
          }}>
            {/* Timeline dot */}
            <Box sx={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              mr: 2,
              mt: 1
            }}>
              <Box sx={{ 
                width: 12, 
                height: 12, 
                borderRadius: '50%', 
                backgroundColor: 'error.main',
                boxShadow: '0 2px 4px rgba(220, 38, 38, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <SignalCellularConnectedNoInternet0Bar sx={{ fontSize: 8, color: 'white' }} />
              </Box>
              {index < offlinePeriods.length - 1 && (
                <Box sx={{ 
                  width: 2, 
                  height: 40, 
                  backgroundColor: 'grey.300',
                  mt: 1
                }} />
              )}
            </Box>
            
            {/* Content */}
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, color: 'error.main', mb: 1 }}>
                Offline Period
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {formatDate(period.startTime)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {period.endTime ? 
                  `Duration: ${formatDuration((new Date(period.endTime) - new Date(period.startTime)) / 1000)}` :
                  'Currently offline'
                }
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    );
  };

  // Render professional status card
  const renderStatusCard = () => (
    <Card sx={{ 
      mb: 3,
      background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
      border: '1px solid #e2e8f0',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
    }}>
      <CardContent sx={{ p: 3 }}>
        <Box display="flex" alignItems="center" gap={2} mb={3}>
          <Box display="flex" alignItems="center" gap={1}>
            <AutoMode sx={{ color: 'primary.main', fontSize: 28 }} />
            <Typography variant="h5" sx={{ fontWeight: 600, color: 'text.primary' }}>
              Professional Recording Status
            </Typography>
          </Box>
          <Chip
            label={isRecording ? 'Recording Active' : 'Recording Stopped'}
            color={isRecording ? 'success' : 'default'}
            variant={isRecording ? 'filled' : 'outlined'}
            icon={isRecording ? <CheckCircle /> : <Warning />}
            sx={{ 
              fontWeight: 600,
              '&.MuiChip-filled': {
                backgroundColor: isRecording ? 'success.main' : 'grey.500',
                color: 'white'
              }
            }}
          />
          {isCurrentlyOffline && (
            <Chip
              label="Currently Offline"
              color="error"
              variant="filled"
              icon={<SignalCellularConnectedNoInternet0Bar />}
              sx={{ fontWeight: 600 }}
            />
          )}
        </Box>

        <Alert 
          severity="info" 
          sx={{ 
            mb: 3,
            backgroundColor: 'info.light',
            color: 'info.contrastText',
            '& .MuiAlert-icon': {
              color: 'info.main'
            }
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            <strong>Professional Automated Recording System:</strong> This camera is configured for continuous automated recording with multi-threaded support and offline detection.
          </Typography>
        </Alert>

        {recordingSession && (
          <Box mt={3}>
            <Grid container spacing={3}>
              <Grid item xs={6} sm={3}>
                <Box sx={{ 
                  p: 2, 
                  backgroundColor: 'background.paper',
                  borderRadius: 2,
                  border: '1px solid #e2e8f0'
                }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Session Started
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mt: 0.5 }}>
                    {formatDate(recordingSession.startTime)}
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Box sx={{ 
                  p: 2, 
                  backgroundColor: 'background.paper',
                  borderRadius: 2,
                  border: '1px solid #e2e8f0'
                }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Current Duration
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mt: 0.5 }}>
                    {recordingSession.startTime ?
                      formatDuration((Date.now() - new Date(recordingSession.startTime).getTime()) / 1000) :
                      '00:00'
                    }
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Box sx={{ 
                  p: 2, 
                  backgroundColor: 'background.paper',
                  borderRadius: 2,
                  border: '1px solid #e2e8f0'
                }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Status
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mt: 0.5 }}>
                    {recordingSession.isRecording ? 'Active' : 'Stopped'}
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Box sx={{ 
                  p: 2, 
                  backgroundColor: 'background.paper',
                  borderRadius: 2,
                  border: '1px solid #e2e8f0'
                }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Offline Periods
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mt: 0.5 }}>
                    {offlinePeriods.length}
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Box>
        )}

        <Box mt={3} display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<Refresh />}
            onClick={loadCameraData}
            sx={{ 
              fontWeight: 600,
              borderColor: 'primary.main',
              color: 'primary.main',
              '&:hover': {
                borderColor: 'primary.dark',
                backgroundColor: 'primary.light',
                color: 'primary.contrastText'
              }
            }}
          >
            Refresh Status
          </Button>
          <Button
            variant="outlined"
            startIcon={<Info />}
            onClick={() => setSnackbar({
              open: true,
              message: 'Professional automated recording system with multi-threaded support and offline detection is active.',
              severity: 'info'
            })}
            sx={{ 
              fontWeight: 600,
              borderColor: 'info.main',
              color: 'info.main',
              '&:hover': {
                borderColor: 'info.dark',
                backgroundColor: 'info.light',
                color: 'info.contrastText'
              }
            }}
          >
            System Info
          </Button>
        </Box>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="300px">
        <Box textAlign="center">
          <CircularProgress 
            size={60}
            sx={{ 
              color: 'primary.main',
              mb: 3
            }} 
          />
          <Typography variant="h6" color="text.primary" sx={{ fontWeight: 600, mb: 1 }}>
            Loading Playback Data
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Please wait while we retrieve the latest recording information...
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ 
      background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
      minHeight: '100vh',
      p: 3
    }}>
      {error && (
        <Alert 
          severity="error" 
          sx={{ 
            mb: 3,
            backgroundColor: 'error.light',
            color: 'error.contrastText',
            '& .MuiAlert-icon': {
              color: 'error.main'
            }
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {error}
          </Typography>
        </Alert>
      )}

      {renderStatusCard()}

      {/* Recordings List */}
      <Card sx={{ 
        background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
      }}>
        <CardContent sx={{ p: 3 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
            <Typography variant="h5" sx={{ fontWeight: 600, color: 'text.primary' }}>
              Available Recordings
            </Typography>
            <Button
              variant="outlined"
              size="small"
              startIcon={<History />}
              onClick={() => setShowHistoryDialog(true)}
              sx={{ 
                fontWeight: 600,
                borderColor: 'primary.main',
                color: 'primary.main',
                '&:hover': {
                  borderColor: 'primary.dark',
                  backgroundColor: 'primary.light',
                  color: 'primary.contrastText'
                }
              }}
            >
              View All
            </Button>
          </Box>

          {recordings.length === 0 ? (
            <Box textAlign="center" py={4}>
              <Videocam sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 600, mb: 1 }}>
                No Recordings Available
              </Typography>
              <Typography variant="body2" color="text.secondary">
                The automated recording system will create recordings as the camera operates.
              </Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {recordings.slice(0, 10).map((recording, index) => (
                <ListItem 
                  key={recording._id} 
                  sx={{ 
                    mb: 2,
                    backgroundColor: 'background.paper',
                    borderRadius: 2,
                    border: '1px solid #e2e8f0',
                    '&:hover': {
                      backgroundColor: '#f1f5f9',
                      borderColor: 'primary.main',
                      transform: 'translateY(-1px)',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                      transition: 'all 0.2s ease-in-out'
                    }
                  }}
                >
                  <ListItemIcon>
                    <Videocam sx={{ color: 'primary.main', fontSize: 28 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Typography variant="h6" sx={{ fontWeight: 600, color: 'text.primary' }}>
                        {formatDate(recording.startTime)}
                      </Typography>
                    }
                    secondary={
                      <Box sx={{ mt: 1 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 0.5 }}>
                          Duration: {formatDuration(recording.duration)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 1 }}>
                          Size: {formatFileSize(recording.size)}
                        </Typography>
                        {recording.metadata?.motionDetected && (
                          <Chip 
                            size="small" 
                            label="Motion Detected" 
                            color="warning" 
                            sx={{ 
                              mr: 1,
                              fontWeight: 600,
                              backgroundColor: 'warning.light',
                              color: 'warning.contrastText'
                            }}
                          />
                        )}
                        {recording.metadata?.anomalyDetected && (
                          <Chip 
                            size="small" 
                            label="Anomaly Detected" 
                            color="error" 
                            sx={{ 
                              fontWeight: 600,
                              backgroundColor: 'error.light',
                              color: 'error.contrastText'
                            }}
                          />
                        )}
                      </Box>
                    }
                  />
                  <ListItemSecondaryAction>
                    <Box display="flex" gap={1}>
                      <Button
                        variant="contained"
                        size="small"
                        startIcon={<PlayArrow />}
                        onClick={() => handlePlayRecording(recording)}
                        sx={{ 
                          fontWeight: 600,
                          backgroundColor: 'success.main',
                          '&:hover': {
                            backgroundColor: 'success.dark'
                          }
                        }}
                      >
                        Play
                      </Button>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDeleteRecording(recording._id)}
                        sx={{ 
                          backgroundColor: 'error.light',
                          color: 'error.contrastText',
                          '&:hover': {
                            backgroundColor: 'error.main'
                          }
                        }}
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
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)'
          }
        }}
      >
        <DialogTitle sx={{ 
          pb: 1,
          background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)',
          color: 'white'
        }}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              Playback: {selectedRecording && formatDate(selectedRecording.startTime)}
            </Typography>
            <IconButton 
              onClick={() => setShowPlaybackDialog(false)}
              sx={{ 
                color: 'white',
                '&:hover': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)'
                }
              }}
            >
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          {selectedRecording && (
            <EnhancedPlaybackPlayer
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
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button 
            onClick={() => setShowPlaybackDialog(false)}
            sx={{ 
              fontWeight: 600,
              backgroundColor: 'primary.main',
              color: 'white',
              '&:hover': {
                backgroundColor: 'primary.dark'
              }
            }}
          >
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
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)'
          }
        }}
      >
        <DialogTitle sx={{ 
          pb: 1,
          background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)',
          color: 'white'
        }}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              Recording History - {cameraName}
            </Typography>
            <IconButton 
              onClick={() => setShowHistoryDialog(false)}
              sx={{ 
                color: 'white',
                '&:hover': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)'
                }
              }}
            >
              <Close />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <Tabs 
            value={tabValue} 
            onChange={handleTabChange} 
            sx={{ 
              mb: 3,
              '& .MuiTabs-indicator': {
                backgroundColor: 'primary.main',
                height: 3
              }
            }}
          >
            <Tab 
              label="Recordings" 
              sx={{ 
                fontWeight: 600,
                '&.Mui-selected': {
                  color: 'primary.main'
                }
              }}
            />
            <Tab 
              label="Offline Periods" 
              sx={{ 
                fontWeight: 600,
                '&.Mui-selected': {
                  color: 'primary.main'
                }
              }}
            />
            <Tab 
              label="System Status" 
              sx={{ 
                fontWeight: 600,
                '&.Mui-selected': {
                  color: 'primary.main'
                }
              }}
            />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, color: 'text.primary', mb: 3 }}>
                All Recordings ({recordings.length})
              </Typography>
              {recordings.length === 0 ? (
                <Box textAlign="center" py={4}>
                  <Videocam sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                  <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 600, mb: 1 }}>
                    No Recordings Found
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    No recordings are available for this camera.
                  </Typography>
                </Box>
              ) : (
                <List sx={{ p: 0 }}>
                  {recordings.map((recording) => (
                    <ListItem 
                      key={recording._id} 
                      sx={{ 
                        mb: 2,
                        backgroundColor: 'background.paper',
                        borderRadius: 2,
                        border: '1px solid #e2e8f0',
                        '&:hover': {
                          backgroundColor: '#f1f5f9',
                          borderColor: 'primary.main',
                          transform: 'translateY(-1px)',
                          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                          transition: 'all 0.2s ease-in-out'
                        }
                      }}
                    >
                      <ListItemIcon>
                        <Videocam sx={{ color: 'primary.main', fontSize: 28 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Typography variant="h6" sx={{ fontWeight: 600, color: 'text.primary' }}>
                            {formatDate(recording.startTime)}
                          </Typography>
                        }
                        secondary={
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 0.5 }}>
                              Duration: {formatDuration(recording.duration)}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 0.5 }}>
                              Size: {formatFileSize(recording.size)}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mb: 1 }}>
                              Status: {recording.status}
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                              {recording.metadata?.motionDetected && (
                                <Chip 
                                  size="small" 
                                  label="Motion Detected" 
                                  color="warning" 
                                  sx={{ 
                                    fontWeight: 600,
                                    backgroundColor: 'warning.light',
                                    color: 'warning.contrastText'
                                  }}
                                />
                              )}
                              {recording.metadata?.anomalyDetected && (
                                <Chip 
                                  size="small" 
                                  label="Anomaly Detected" 
                                  color="error" 
                                  sx={{ 
                                    fontWeight: 600,
                                    backgroundColor: 'error.light',
                                    color: 'error.contrastText'
                                  }}
                                />
                              )}
                            </Box>
                          </Box>
                        }
                      />
                      <ListItemSecondaryAction>
                        <Box display="flex" gap={1}>
                          <Button
                            variant="contained"
                            size="small"
                            startIcon={<PlayArrow />}
                            onClick={() => handlePlayRecording(recording)}
                            sx={{ 
                              fontWeight: 600,
                              backgroundColor: 'success.main',
                              '&:hover': {
                                backgroundColor: 'success.dark'
                              }
                            }}
                          >
                            Play
                          </Button>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteRecording(recording._id)}
                            sx={{ 
                              backgroundColor: 'error.light',
                              color: 'error.contrastText',
                              '&:hover': {
                                backgroundColor: 'error.main'
                              }
                            }}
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
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, color: 'text.primary', mb: 3 }}>
                Offline Periods ({offlinePeriods.length})
              </Typography>
              <Alert 
                severity="info" 
                sx={{ 
                  mb: 3,
                  backgroundColor: 'info.light',
                  color: 'info.contrastText',
                  '& .MuiAlert-icon': {
                    color: 'info.main'
                  }
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  Offline periods indicate when the camera was not recording or accessible. 
                  During these periods, "No content available" will be shown in playback.
                </Typography>
              </Alert>
              {renderOfflineTimeline()}
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, color: 'text.primary', mb: 3 }}>
                System Status
              </Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card sx={{ 
                    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                  }}>
                    <CardContent sx={{ p: 3 }}>
                      <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, color: 'text.primary' }}>
                        Recording Status
                      </Typography>
                      <Box display="flex" alignItems="center" gap={1} mb={2}>
                        <Chip
                          label={isRecording ? 'Active' : 'Stopped'}
                          color={isRecording ? 'success' : 'default'}
                          size="small"
                          sx={{ fontWeight: 600 }}
                        />
                        {isCurrentlyOffline && (
                          <Chip
                            label="Offline"
                            color="error"
                            size="small"
                            icon={<SignalCellularConnectedNoInternet0Bar />}
                            sx={{ fontWeight: 600 }}
                          />
                        )}
                      </Box>
                      {recordingSession && (
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                            <strong>Session Start:</strong> {formatDate(recordingSession.startTime)}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                            <strong>Duration:</strong> {formatDuration((Date.now() - new Date(recordingSession.startTime).getTime()) / 1000)}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            <strong>Thread ID:</strong> {recordingSession.threadId || 'N/A'}
                          </Typography>
                        </Box>
                      )}
                    </CardContent>
                  </Card>
                </Grid>
                
                <Grid item xs={12} md={6}>
                  <Card sx={{ 
                    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                  }}>
                    <CardContent sx={{ p: 3 }}>
                      <Typography variant="h6" gutterBottom sx={{ fontWeight: 600, color: 'text.primary' }}>
                        Statistics
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                        <strong>Total Recordings:</strong> {recordings.length}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                        <strong>Offline Periods:</strong> {offlinePeriods.length}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500, mb: 1 }}>
                        <strong>Currently Offline:</strong> {isCurrentlyOffline ? 'Yes' : 'No'}
                      </Typography>
                      {playbackInfo && (
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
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
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button 
            onClick={() => setShowHistoryDialog(false)}
            sx={{ 
              fontWeight: 600,
              backgroundColor: 'primary.main',
              color: 'white',
              '&:hover': {
                backgroundColor: 'primary.dark'
              }
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity}
          sx={{ 
            fontWeight: 500,
            borderRadius: 2,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            '&.MuiAlert-standardSuccess': {
              backgroundColor: 'success.light',
              color: 'success.contrastText',
              '& .MuiAlert-icon': {
                color: 'success.main'
              }
            },
            '&.MuiAlert-standardError': {
              backgroundColor: 'error.light',
              color: 'error.contrastText',
              '& .MuiAlert-icon': {
                color: 'error.main'
              }
            },
            '&.MuiAlert-standardWarning': {
              backgroundColor: 'warning.light',
              color: 'warning.contrastText',
              '& .MuiAlert-icon': {
                color: 'warning.main'
              }
            },
            '&.MuiAlert-standardInfo': {
              backgroundColor: 'info.light',
              color: 'info.contrastText',
              '& .MuiAlert-icon': {
                color: 'info.main'
              }
            }
          }}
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