import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Grid, Card, CardContent, CardMedia,
  Button, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl,
  InputLabel
} from '@mui/material';
import { 
  WarningAmber as AlertIcon,
  Visibility as ViewIcon,
  Done as ResolvedIcon,
  Close as FalseAlarmIcon,
  MoreVert as MoreIcon
} from '@mui/icons-material';
import axios from 'axios';

const statusColors = {
  new: 'error',
  reviewing: 'warning',
  resolved: 'success',
  false_alarm: 'default'
};

const AnomalyDashboard = () => {
  const [anomalies, setAnomalies] = useState([]);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  
  useEffect(() => {
    fetchAnomalies();
    // Fetch anomalies every 30 seconds
    const interval = setInterval(fetchAnomalies, 30000);
    return () => clearInterval(interval);
  }, []);
  
  const fetchAnomalies = async () => {
    try {
      const response = await axios.get('/api/anomalies');
      setAnomalies(response.data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (error) {
      console.error('Error fetching anomalies:', error);
    }
  };
  
  const handleViewAnomaly = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setStatus(anomaly.status);
    setNotes(anomaly.notes || '');
    setDialogOpen(true);
  };
  
  const handleUpdateAnomaly = async () => {
    try {
      await axios.put(`/api/anomalies/${selectedAnomaly._id}`, {
        status,
        notes
      });
      setDialogOpen(false);
      fetchAnomalies();
    } catch (error) {
      console.error('Error updating anomaly:', error);
    }
  };
  
  const getTodayAnomalies = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return anomalies.filter(a => new Date(a.createdAt) >= today);
  };
  
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Anomaly Detection Dashboard
      </Typography>
      
      {/* Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'error.light' }}>
            <CardContent>
              <Typography variant="h6">Today's Alerts</Typography>
              <Typography variant="h3">{getTodayAnomalies().length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'warning.light' }}>
            <CardContent>
              <Typography variant="h6">Pending Review</Typography>
              <Typography variant="h3">
                {anomalies.filter(a => a.status === 'new').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'success.light' }}>
            <CardContent>
              <Typography variant="h6">Resolved</Typography>
              <Typography variant="h3">
                {anomalies.filter(a => a.status === 'resolved').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ bgcolor: 'grey.200' }}>
            <CardContent>
              <Typography variant="h6">False Alarms</Typography>
              <Typography variant="h3">
                {anomalies.filter(a => a.status === 'false_alarm').length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      
      {/* Anomalies Table */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="h5" gutterBottom>Recent Anomalies</Typography>
        
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Time</TableCell>
                <TableCell>Confidence</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {anomalies.map((anomaly) => (
                <TableRow key={anomaly._id}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <AlertIcon color="error" sx={{ mr: 1 }} />
                      {anomaly.type}
                    </Box>
                  </TableCell>
                  <TableCell>{anomaly.location}</TableCell>
                  <TableCell>{new Date(anomaly.createdAt).toLocaleString()}</TableCell>
                  <TableCell>{(anomaly.confidence * 100).toFixed(1)}%</TableCell>
                  <TableCell>
                    <Chip 
                      label={anomaly.status} 
                      color={statusColors[anomaly.status]}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Button 
                      startIcon={<ViewIcon />}
                      onClick={() => handleViewAnomaly(anomaly)}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      
      {/* Anomaly Detail Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        {selectedAnomaly && (
          <>
            <DialogTitle>
              {selectedAnomaly.type} Detected at {selectedAnomaly.location}
            </DialogTitle>
            <DialogContent>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <img 
                    src={selectedAnomaly.frameData} 
                    alt="Anomaly" 
                    style={{ width: '100%', borderRadius: 8 }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="body1">
                    <strong>Time:</strong> {new Date(selectedAnomaly.createdAt).toLocaleString()}
                  </Typography>
                  <Typography variant="body1">
                    <strong>Confidence:</strong> {(selectedAnomaly.confidence * 100).toFixed(1)}%
                  </Typography>
                  <Typography variant="body1">
                    <strong>Camera:</strong> {selectedAnomaly.cameraId}
                  </Typography>
                  
                  <Box sx={{ mt: 3 }}>
                    <FormControl fullWidth sx={{ mb: 2 }}>
                      <InputLabel>Status</InputLabel>
                      <Select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        label="Status"
                      >
                        <MenuItem value="new">New</MenuItem>
                        <MenuItem value="reviewing">Reviewing</MenuItem>
                        <MenuItem value="resolved">Resolved</MenuItem>
                        <MenuItem value="false_alarm">False Alarm</MenuItem>
                      </Select>
                    </FormControl>
                    
                    <TextField
                      label="Notes"
                      multiline
                      rows={4}
                      fullWidth
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </Box>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button 
                variant="contained" 
                color="primary"
                onClick={handleUpdateAnomaly}
              >
                Update
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default AnomalyDashboard;
