import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Tabs, Tab, Box, Typography, Alert, CircularProgress,
  Paper, List, ListItem, ListItemText, Divider, LinearProgress,
  Select, MenuItem, FormControl, InputLabel
} from '@mui/material';
import axios from 'axios';
import VideoTestPlayer from './VideoTestPlayer';

function TabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`camera-test-tabpanel-${index}`}
      aria-labelledby={`camera-test-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const CameraTestDialog = ({ open, onClose, camera }) => {
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [liveTestActive, setLiveTestActive] = useState(false);
  const [liveDetections, setLiveDetections] = useState([]);
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [selectedTestVideo, setSelectedTestVideo] = useState('violence.mp4');

  // Available test videos
  const testVideos = [
    { value: 'violence.mp4', label: 'Violence Test Video' },
    { value: 'violence1.mp4', label: 'Violence Test Video 1' },
    { value: 'nonViolence.mp4', label: 'Non-Violence Test Video' },
    { value: 'nonviolence.mp4', label: 'Non-Violence Test Video 2' }
  ];

  useEffect(() => {
    // Reset state when dialog opens
    if (open) {
      setResults(null);
      setError(null);
      setLiveTestActive(false);
      setLiveDetections([]);
      setShowVideoPlayer(false);
    }
  }, [open]);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
    setShowVideoPlayer(false); // Close video player when switching tabs
  };

  const testWithVideo = async () => {
    setLoading(true);
    setError(null);
    setResults(null);
    
    try {
      const response = await axios.get('http://localhost:5001/test-video');
      setResults(response.data);
    } catch (err) {
      console.error('Error testing video:', err);
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const openVideoPlayer = () => {
    setShowVideoPlayer(true);
  };

  const startLiveTest = () => {
    setLiveTestActive(true);
    setLiveDetections([]);
    
    // Subscribe to anomaly events with a specific test handler
    // This would connect to your WebSocket service and listen for anomaly events
    window.addEventListener('anomaly-detected', handleAnomalyDetection);
    
    // Show instructions to simulate activity
    setError("Please simulate violent activity in front of the camera. This test will run for 30 seconds.");
    
    // End test after 30 seconds
    setTimeout(() => {
      stopLiveTest();
    }, 30000);
  };

  const stopLiveTest = () => {
    setLiveTestActive(false);
    window.removeEventListener('anomaly-detected', handleAnomalyDetection);
    setError(null);
  };

  const handleAnomalyDetection = (event) => {
    const detection = event.detail;
    setLiveDetections(prev => [...prev, {
      timestamp: new Date(),
      type: detection.type,
      confidence: detection.confidence
    }]);
  };

  return (
    <>
      <Dialog 
        open={open} 
        onClose={onClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Test Camera: {camera?.name || 'Unknown Camera'}
        </DialogTitle>
        
        <DialogContent>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={handleTabChange}>
              <Tab label="Video Analysis Test" />
              <Tab label="Simple API Test" />
              <Tab label="Live Camera Test" />
            </Tabs>
          </Box>
          
          {/* Video Analysis Test Tab */}
          <TabPanel value={tabValue} index={0}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              This will play a test video and show real-time violence detection results using the MoviNet A2 model.
            </Typography>
            
            <Box sx={{ mb: 3 }}>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Select Test Video</InputLabel>
                <Select
                  value={selectedTestVideo}
                  onChange={(e) => setSelectedTestVideo(e.target.value)}
                  label="Select Test Video"
                >
                  {testVideos.map((video) => (
                    <MenuItem key={video.value} value={video.value}>
                      {video.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              
              <Button 
                variant="contained" 
                color="primary" 
                onClick={openVideoPlayer}
                fullWidth
                size="large"
              >
                🎬 Play & Analyze Test Video
              </Button>
            </Box>
            
            <Alert severity="info">
              <Typography variant="body2">
                <strong>What this test does:</strong><br/>
                • Plays the selected test video in a video player<br/>
                • Processes video frames through the MoviNet A2 model<br/>
                • Shows detection alerts overlaid on the video in real-time<br/>
                • Displays confidence scores and severity levels<br/>
                • Same ML model used for live camera feeds
              </Typography>
            </Alert>
          </TabPanel>
          
          {/* Simple API Test Tab */}
          <TabPanel value={tabValue} index={1}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              This will test the violence detection API with a simulated video analysis.
            </Typography>
            
            <Button 
              variant="contained" 
              color="primary" 
              onClick={testWithVideo} 
              disabled={loading}
              sx={{ mb: 3 }}
            >
              {loading ? <CircularProgress size={24} sx={{ mr: 1 }} /> : null}
              {loading ? 'Processing...' : 'Run API Test'}
            </Button>
            
            {error && (
              <Alert severity="error" sx={{ my: 2 }}>
                {error}
              </Alert>
            )}
            
            {results && (
              <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
                <Typography variant="h6">Test Results</Typography>
                
                <Box sx={{ my: 2 }}>
                  <Typography><strong>Frames Processed:</strong> {results.frames_processed}</Typography>
                  <Typography><strong>Anomaly Detected:</strong> {results.anomaly_detected ? 'Yes' : 'No'}</Typography>
                  {results.results && results.results.length > 0 && (
                    <Typography><strong>Violence Incidents:</strong> {results.results.length}</Typography>
                  )}
                </Box>
                
                {results.results && results.results.length > 0 ? (
                  <>
                    <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>
                      Detection Results:
                    </Typography>
                    
                    <List sx={{ bgcolor: 'background.paper', maxHeight: 300, overflow: 'auto' }}>
                      {results.results.map((result, idx) => (
                        <React.Fragment key={idx}>
                          <ListItem>
                            <ListItemText 
                              primary={`${result.type} (${(result.confidence * 100).toFixed(1)}%)`}
                              secondary={`Severity: ${result.severity_level} | Event: ${result.event_type}`}
                            />
                          </ListItem>
                          {idx < results.results.length - 1 && <Divider />}
                        </React.Fragment>
                      ))}
                    </List>
                  </>
                ) : (
                  <Alert severity="success">No violence detected in the test.</Alert>
                )}
              </Paper>
            )}
          </TabPanel>
          
          {/* Live Camera Test Tab - existing code */}
          <TabPanel value={tabValue} index={2}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              This will test the violence detection model using the live camera feed. The test will run for 30 seconds.
            </Typography>
            
            <Button 
              variant="contained" 
              color={liveTestActive ? "error" : "primary"}
              onClick={liveTestActive ? stopLiveTest : startLiveTest}
              sx={{ mb: 3 }}
            >
              {liveTestActive ? 'Stop Test' : 'Start Live Test'}
            </Button>
            
            {error && (
              <Alert severity="info" sx={{ my: 2 }}>
                {error}
              </Alert>
            )}
            
            {liveTestActive && (
              <Box sx={{ my: 2 }}>
                <Typography variant="subtitle1">
                  Test in progress... {liveDetections.length > 0 ? `(${liveDetections.length} detections)` : ''}
                </Typography>
                <LinearProgress />
              </Box>
            )}
            
            {liveDetections.length > 0 && (
              <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
                <Typography variant="h6">Live Detections</Typography>
                
                <List sx={{ bgcolor: 'background.paper', maxHeight: 300, overflow: 'auto' }}>
                  {liveDetections.map((detection, idx) => (
                    <React.Fragment key={idx}>
                      <ListItem>
                        <ListItemText 
                          primary={`${detection.type} (${(detection.confidence * 100).toFixed(1)}%)`}
                          secondary={`At ${detection.timestamp.toLocaleTimeString()}`}
                        />
                      </ListItem>
                      {idx < liveDetections.length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              </Paper>
            )}
          </TabPanel>
        </DialogContent>
        
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
      
      {/* Video Test Player */}
      <VideoTestPlayer
        open={showVideoPlayer}
        onClose={() => setShowVideoPlayer(false)}
        testVideo={selectedTestVideo}
      />
    </>
  );
};

export default CameraTestDialog;

