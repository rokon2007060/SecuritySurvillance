import React, { useState, useEffect } from 'react';
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, Typography, Box, CircularProgress, Tabs, Tab,
  List, ListItem, ListItemText, Divider, Paper, Alert
} from '@mui/material';
import axios from 'axios';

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

  useEffect(() => {
    // Reset state when dialog opens
    if (open) {
      setResults(null);
      setError(null);
      setLiveTestActive(false);
      setLiveDetections([]);
    }
  }, [open]);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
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
            <Tab label="Test with Demo Video" />
            <Tab label="Live Camera Test" />
          </Tabs>
        </Box>
        
        <TabPanel value={tabValue} index={0}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            This will test the violence detection model using a pre-recorded demo video at ml_service/resources/violence.mp4
          </Typography>
          
          <Button 
            variant="contained" 
            color="primary" 
            onClick={testWithVideo} 
            disabled={loading}
            sx={{ mb: 3 }}
          >
            {loading ? <CircularProgress size={24} sx={{ mr: 1 }} /> : null}
            {loading ? 'Processing...' : 'Run Video Test'}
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
                <Typography><strong>Video Duration:</strong> {results.duration.toFixed(2)} seconds</Typography>
                <Typography><strong>Frames Processed:</strong> {results.frames_processed}</Typography>
                <Typography><strong>Violence Incidents:</strong> {results.violence_incidents}</Typography>
              </Box>
              
              {results.violence_incidents > 0 ? (
                <>
                  <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>
                    Violence Incidents:
                  </Typography>
                  
                  <List sx={{ bgcolor: 'background.paper', maxHeight: 300, overflow: 'auto' }}>
                    {results.results.map((incident, idx) => (
                      <React.Fragment key={idx}>
                        <ListItem>
                          <ListItemText 
                            primary={`${incident.type} (${(incident.confidence * 100).toFixed(1)}%)`}
                            secondary={`At ${incident.timestamp.toFixed(2)} seconds (frame ${incident.frame})`}
                          />
                        </ListItem>
                        {idx < results.results.length - 1 && <Divider />}
                      </React.Fragment>
                    ))}
                  </List>
                </>
              ) : (
                <Alert severity="info">No violence detected in the video.</Alert>
              )}
            </Paper>
          )}
        </TabPanel>
        
        <TabPanel value={tabValue} index={1}>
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
        <Button onClick={onClose} color="primary">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CameraTestDialog;

