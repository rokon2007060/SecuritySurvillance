import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Paper,
  Button,
  TextField,
  Card,
  CardMedia,
  CardContent,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Divider,
  Alert,
  Tooltip
} from '@mui/material';
import {
  CheckCircle as ConfirmIcon,
  Cancel as RejectIcon,
  DoneAll as SolvedIcon,
  Info as InfoIcon,
  NotificationsActive as AlertIcon,
  Videocam as CameraIcon,
  Preview as ReviewIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useParams } from 'react-router-dom';

const AnomalyReview = () => {
  const { id } = useParams(); // For single anomaly review if ID is provided
  
  const [anomalies, setAnomalies] = useState([]);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('new');
  const [notes, setNotes] = useState('');
  
  // Alert/notification
  const [alertMessage, setAlertMessage] = useState(null);
  const [alertSeverity, setAlertSeverity] = useState('info');
  
  // Fetch anomalies on component mount or when ID changes
  useEffect(() => {
    fetchAnomalies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, statusFilter]);
  
  const fetchAnomalies = async () => {
    try {
      setLoading(true);
      
      let url = 'http://localhost:5000/api/anomalies';
      if (id) {
        url = `http://localhost:5000/api/anomalies/${id}`;
      } else if (statusFilter) {
        url = `http://localhost:5000/api/anomalies?status=${statusFilter}`;
      }
      
      const response = await axios.get(url, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      if (id) {
        // Single anomaly view
        setSelectedAnomaly(response.data);
        setAnomalies([response.data]);
      } else {
        // List view
        setAnomalies(response.data);
        if (response.data.length > 0 && !selectedAnomaly) {
          setSelectedAnomaly(response.data[0]);
        }
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching anomalies:', error);
      showAlert('Error fetching anomalies: ' + (error.response?.data?.msg || error.message), 'error');
      setLoading(false);
    }
  };
  
  const handleStatusFilterChange = (event) => {
    setStatusFilter(event.target.value);
  };
  
  const selectAnomaly = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setNotes('');
  };
  
  const handleNotesChange = (event) => {
    setNotes(event.target.value);
  };
  
  // Update anomaly status
  const updateAnomalyStatus = async (newStatus) => {
    if (!selectedAnomaly) return;
    
    try {
      await axios.put(`http://localhost:5000/api/anomalies/${selectedAnomaly._id}/status`, {
        status: newStatus,
        notes: notes
      }, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showAlert(`Anomaly marked as ${newStatus}`, 'success');
      
      // Update the local state
      setAnomalies(anomalies.map(a => 
        a._id === selectedAnomaly._id ? {...a, status: newStatus} : a
      ));
      
      setSelectedAnomaly({...selectedAnomaly, status: newStatus});
      
      // If in filtered view, refresh the list
      if (statusFilter) {
        fetchAnomalies();
      }
    } catch (error) {
      console.error('Error updating anomaly status:', error);
      showAlert('Error updating status: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Mark anomaly as solved/unsolved
  const updateAnomaly = async (isSolved) => {
    if (!selectedAnomaly) return;
    
    try {
      await axios.put(`http://localhost:5000/api/anomalies/${selectedAnomaly._id}`, {
        solved: isSolved,
        notes: notes
      }, {
        headers: {
          'x-auth-token': localStorage.getItem('token')
        }
      });
      
      showAlert(`Anomaly marked as ${isSolved ? 'solved' : 'unsolved'}`, 'success');
      
      // Update the local state
      setAnomalies(anomalies.map(a => 
        a._id === selectedAnomaly._id ? {...a, solved: isSolved} : a
      ));
      
      setSelectedAnomaly({...selectedAnomaly, solved: isSolved});
    } catch (error) {
      console.error('Error updating anomaly:', error);
      showAlert('Error updating anomaly: ' + (error.response?.data?.msg || error.message), 'error');
    }
  };
  
  // Helper function to show alerts
  const showAlert = (message, severity = 'info') => {
    setAlertMessage(message);
    setAlertSeverity(severity);
    setTimeout(() => {
      setAlertMessage(null);
    }, 5000);
  };
  
  // Helper to format date
  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    return date.toLocaleString();
  };
  
  // Get severity color
  const getSeverityColor = (level) => {
    switch(level) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'success';
      default: return 'default';
    }
  };
  
  // Get status color
  const getStatusColor = (status) => {
    switch(status) {
      case 'confirmed': return 'success';
      case 'reviewing': return 'warning';
      case 'resolved': return 'info';
      case 'false_alarm': return 'error';
      default: return 'default';
    }
  };

  return (
    <Container maxWidth="xl">
      <Typography variant="h4" component="h1" gutterBottom sx={{ my: 3 }}>
        <ReviewIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
        Anomaly Review
      </Typography>
      
      {alertMessage && (
        <Alert severity={alertSeverity} sx={{ mb: 2 }}>{alertMessage}</Alert>
      )}
      
      <Grid container spacing={3}>
        {/* Filter and Anomaly List */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2, mb: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Status Filter</InputLabel>
              <Select
                value={statusFilter}
                label="Status Filter"
                onChange={handleStatusFilterChange}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="new">New</MenuItem>
                <MenuItem value="reviewing">Reviewing</MenuItem>
                <MenuItem value="confirmed">Confirmed</MenuItem>
                <MenuItem value="resolved">Resolved</MenuItem>
                <MenuItem value="false_alarm">False Alarm</MenuItem>
              </Select>
            </FormControl>
            
            <Typography variant="h6" gutterBottom>
              Anomalies
              <Chip 
                label={anomalies.length} 
                color="primary" 
                size="small" 
                sx={{ ml: 1 }}
              />
            </Typography>
            
            <Box sx={{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto' }}>
              {loading ? (
                <Typography>Loading anomalies...</Typography>
              ) : anomalies.length === 0 ? (
                <Typography>No anomalies found.</Typography>
              ) : (
                anomalies.map((anomaly) => (
                  <Paper 
                    key={anomaly._id}
                    elevation={selectedAnomaly?._id === anomaly._id ? 3 : 1}
                    sx={{ 
                      p: 2, 
                      mb: 2, 
                      cursor: 'pointer',
                      border: selectedAnomaly?._id === anomaly._id ? '2px solid #1976d2' : 'none',
                      bgcolor: selectedAnomaly?._id === anomaly._id ? 'rgba(25, 118, 210, 0.08)' : 'background.paper',
                    }}
                    onClick={() => selectAnomaly(anomaly)}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Chip 
                        label={anomaly.type} 
                        size="small" 
                        color="primary"
                      />
                      <Chip 
                        label={anomaly.status} 
                        size="small" 
                        color={getStatusColor(anomaly.status)}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                      <CameraIcon fontSize="small" sx={{ mr: 1 }} />
                      <Typography variant="body2">{anomaly.cameraName}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                      <AlertIcon fontSize="small" sx={{ mr: 1 }} />
                      <Typography variant="body2">
                        {anomaly.eventType} - 
                        <Chip 
                          label={anomaly.severityLevel} 
                          size="small" 
                          color={getSeverityColor(anomaly.severityLevel)}
                          sx={{ ml: 1 }}
                        />
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(anomaly.timestamp)}
                    </Typography>
                  </Paper>
                ))
              )}
            </Box>
          </Paper>
        </Grid>
        
        {/* Selected Anomaly Details */}
        <Grid item xs={12} md={8}>
          {selectedAnomaly ? (
            <Paper sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h5">
                  {selectedAnomaly.type} 
                  <Chip 
                    label={selectedAnomaly.eventType} 
                    size="small" 
                    color="primary"
                    sx={{ ml: 1 }}
                  />
                </Typography>
                <Chip 
                  label={`${Math.round(selectedAnomaly.confidence * 100)}% Confidence`} 
                  color={selectedAnomaly.confidence > 0.7 ? 'success' : 'warning'}
                />
              </Box>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={7}>
                  <Card>
                    <CardMedia
                      component="img"
                      image={selectedAnomaly.frameData}
                      alt={`Anomaly ${selectedAnomaly.type}`}
                      sx={{ maxHeight: '400px', objectFit: 'contain' }}
                    />
                    <CardContent>
                      <Typography variant="body2" color="text.secondary">
                        Frame captured at {formatDate(selectedAnomaly.timestamp)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
                
                <Grid item xs={12} md={5}>
                  <Typography variant="h6" gutterBottom>Details</Typography>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2">Location</Typography>
                    <Typography variant="body2">{selectedAnomaly.location}</Typography>
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2">Camera</Typography>
                    <Typography variant="body2">{selectedAnomaly.cameraName}</Typography>
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2">Severity</Typography>
                    <Chip 
                      label={selectedAnomaly.severityLevel} 
                      color={getSeverityColor(selectedAnomaly.severityLevel)}
                      size="small"
                    />
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2">Status</Typography>
                    <Chip 
                      label={selectedAnomaly.status} 
                      color={getStatusColor(selectedAnomaly.status)}
                      size="small"
                    />
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2">Solved</Typography>
                    <Chip 
                      label={selectedAnomaly.solved ? 'Yes' : 'No'} 
                      color={selectedAnomaly.solved ? 'success' : 'default'}
                      size="small"
                    />
                  </Box>
                  
                  {selectedAnomaly.notes && (
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="subtitle2">Notes</Typography>
                      <Typography variant="body2">{selectedAnomaly.notes}</Typography>
                    </Box>
                  )}
                </Grid>
                
                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  
                  <Typography variant="h6" gutterBottom>Review</Typography>
                  
                  <TextField
                    label="Notes"
                    multiline
                    rows={3}
                    fullWidth
                    variant="outlined"
                    value={notes}
                    onChange={handleNotesChange}
                    sx={{ mb: 3 }}
                    placeholder="Add notes about this anomaly..."
                  />
                  
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box>
                      <Tooltip title="Mark as confirmed anomaly">
                        <Button
                          variant="contained"
                          color="success"
                          startIcon={<ConfirmIcon />}
                          onClick={() => updateAnomalyStatus('confirmed')}
                          sx={{ mr: 1 }}
                        >
                          Confirm
                        </Button>
                      </Tooltip>
                      
                      <Tooltip title="Mark as false alarm">
                        <Button
                          variant="contained"
                          color="error"
                          startIcon={<RejectIcon />}
                          onClick={() => updateAnomalyStatus('false_alarm')}
                          sx={{ mr: 1 }}
                        >
                          False Alarm
                        </Button>
                      </Tooltip>
                      
                      <Tooltip title="Set for review">
                        <Button
                          variant="contained"
                          color="warning"
                          startIcon={<ReviewIcon />}
                          onClick={() => updateAnomalyStatus('reviewing')}
                        >
                          Reviewing
                        </Button>
                      </Tooltip>
                    </Box>
                    
                    <Box>
                      <Tooltip title={selectedAnomaly.solved ? "Mark as unsolved" : "Mark as solved"}>
                        <Button
                          variant="outlined"
                          color={selectedAnomaly.solved ? "error" : "success"}
                          startIcon={<SolvedIcon />}
                          onClick={() => updateAnomaly(!selectedAnomaly.solved)}
                        >
                          {selectedAnomaly.solved ? "Unsolved" : "Solved"}
                        </Button>
                      </Tooltip>
                    </Box>
                  </Box>
                </Grid>
              </Grid>
            </Paper>
          ) : (
            <Paper sx={{ p: 3, textAlign: 'center', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box>
                <InfoIcon sx={{ fontSize: 60, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6">
                  Select an anomaly from the list to review
                </Typography>
              </Box>
            </Paper>
          )}
        </Grid>
      </Grid>
    </Container>
  );
};

export default AnomalyReview; 