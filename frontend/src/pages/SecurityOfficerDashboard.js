import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Grid,
  Paper,
  Box,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  Assignment as AssignmentIcon,
  ViewList as ViewListIcon,
  Security as SecurityIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useUser } from '../context/UserContext';

// TabPanel component
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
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

const SecurityOfficerDashboard = () => {
  const { user } = useUser();
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [assignedAreas, setAssignedAreas] = useState([]);
  const [assignedCameras, setAssignedCameras] = useState([]);
  const [activeAnomalies, setActiveAnomalies] = useState([]);
  const [acknowledgeDialogOpen, setAcknowledgeDialogOpen] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [acknowledgmentNotes, setAcknowledgmentNotes] = useState('');
  const [escalationLevel, setEscalationLevel] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        
        // Fetch assigned areas
        const areasResponse = await axios.get(
          'http://localhost:5000/api/security/assigned-areas',
          { headers: { 'x-auth-token': token } }
        );
        
        // Fetch assigned cameras
        const camerasResponse = await axios.get(
          'http://localhost:5000/api/security/assigned-cameras',
          { headers: { 'x-auth-token': token } }
        );
        
        // Fetch active anomalies
        const anomaliesResponse = await axios.get(
          'http://localhost:5000/api/security/active-anomalies',
          { headers: { 'x-auth-token': token } }
        );
        
        setAssignedAreas(areasResponse.data);
        setAssignedCameras(camerasResponse.data);
        setActiveAnomalies(anomaliesResponse.data);
      } catch (err) {
        console.error('Error fetching security officer data:', err);
        setError('Failed to load data. Please try again later.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };
  
  const handleAcknowledgeAnomaly = (anomaly) => {
    setSelectedAnomaly(anomaly);
    setAcknowledgmentNotes('');
    setEscalationLevel(anomaly.severityLevel || 'medium');
    setAcknowledgeDialogOpen(true);
  };
  
  const handleAcknowledgeSubmit = async () => {
    try {
      const token = localStorage.getItem('token');
      
      await axios.post(
        `http://localhost:5000/api/anomalies/${selectedAnomaly._id}/acknowledge`,
        {
          notes: acknowledgmentNotes,
          escalationLevel
        },
        { headers: { 'x-auth-token': token } }
      );
      
      // Update the anomalies list
      setActiveAnomalies(
        activeAnomalies.map(anomaly => 
          anomaly._id === selectedAnomaly._id
            ? { ...anomaly, status: 'acknowledged', acknowledgment: { notes: acknowledgmentNotes } }
            : anomaly
        )
      );
      
      setAcknowledgeDialogOpen(false);
    } catch (err) {
      console.error('Error acknowledging anomaly:', err);
      setError('Failed to acknowledge anomaly. Please try again.');
    }
  };
  
  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high':
        return 'error';
      case 'medium':
        return 'warning';
      case 'low':
        return 'success';
      default:
        return 'default';
    }
  };
  
  if (loading) {
    return (
      <Container sx={{ py: 4, textAlign: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }
  
  if (error) {
    return (
      <Container sx={{ py: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom display="flex" alignItems="center">
        <SecurityIcon sx={{ mr: 1 }} />
        Security Officer Dashboard
      </Typography>
      
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Welcome back, {user?.firstName || user?.username || 'Officer'}!
      </Typography>
      
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label="Active Anomalies" icon={<AssignmentIcon />} iconPosition="start" />
          <Tab label="Assigned Areas" icon={<ViewListIcon />} iconPosition="start" />
        </Tabs>
      </Box>
      
      <TabPanel value={tabValue} index={0}>
        <Typography variant="h6" gutterBottom>
          Active Anomalies Requiring Attention
        </Typography>
        
        {activeAnomalies.length === 0 ? (
          <Alert severity="info">No active anomalies at this time. All clear!</Alert>
        ) : (
          <Grid container spacing={3}>
            {activeAnomalies.map(anomaly => (
              <Grid item xs={12} key={anomaly._id}>
                <Paper sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6">
                      {anomaly.type} 
                      <Chip 
                        label={anomaly.severityLevel} 
                        color={getSeverityColor(anomaly.severityLevel)}
                        size="small"
                        sx={{ ml: 2 }}
                      />
                    </Typography>
                    <Chip 
                      label={anomaly.status}
                      color={anomaly.status === 'new' ? 'error' : 'default'}
                    />
                  </Box>
                  
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="textSecondary">
                      Camera: {anomaly.cameraName || 'Unknown'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Location: {anomaly.location || 'Unknown'}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Detected: {new Date(anomaly.timestamp).toLocaleString()}
                    </Typography>
                  </Box>
                  
                  {anomaly.status === 'new' ? (
                    <Button 
                      variant="contained" 
                      color="primary"
                      onClick={() => handleAcknowledgeAnomaly(anomaly)}
                    >
                      Acknowledge
                    </Button>
                  ) : (
                    <Typography variant="body2">
                      Acknowledged: {anomaly.acknowledgment?.acknowledgedAt 
                        ? new Date(anomaly.acknowledgment.acknowledgedAt).toLocaleString()
                        : 'Pending'}
                    </Typography>
                  )}
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>
      
      <TabPanel value={tabValue} index={1}>
        <Typography variant="h6" gutterBottom>
          Your Assigned Areas
        </Typography>
        
        {assignedAreas.length === 0 ? (
          <Alert severity="info">No areas have been assigned to you yet.</Alert>
        ) : (
          <Grid container spacing={3}>
            {assignedAreas.map(area => (
              <Grid item xs={12} md={6} key={area._id}>
                <Paper sx={{ p: 2 }}>
                  <Typography variant="h6">{area.name}</Typography>
                  <Typography variant="body2" color="textSecondary" paragraph>
                    {area.description}
                  </Typography>
                  
                  <Divider sx={{ my: 2 }} />
                  
                  <Typography variant="subtitle2" gutterBottom>
                    Cameras in this area:
                  </Typography>
                  
                  <List dense>
                    {area.cameras && area.cameras.length > 0 ? (
                      area.cameras.map(camera => (
                        <ListItem key={camera._id}>
                          <ListItemText 
                            primary={camera.name} 
                            secondary={camera.location} 
                          />
                        </ListItem>
                      ))
                    ) : (
                      <ListItem>
                        <ListItemText primary="No cameras assigned to this area" />
                      </ListItem>
                    )}
                  </List>
                </Paper>
              </Grid>
            ))}
          </Grid>
        )}
      </TabPanel>
      
      {/* Acknowledge Dialog */}
      <Dialog open={acknowledgeDialogOpen} onClose={() => setAcknowledgeDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Acknowledge Anomaly</DialogTitle>
        <DialogContent>
          {selectedAnomaly && (
            <>
              <Typography variant="subtitle1" gutterBottom>
                {selectedAnomaly.type} at {selectedAnomaly.location}
              </Typography>
              
              <TextField
                label="Acknowledgment Notes"
                value={acknowledgmentNotes}
                onChange={(e) => setAcknowledgmentNotes(e.target.value)}
                multiline
                rows={4}
                fullWidth
                margin="normal"
              />
              
              <FormControl fullWidth margin="normal">
                <InputLabel>Escalation Level</InputLabel>
                <Select
                  value={escalationLevel}
                  onChange={(e) => setEscalationLevel(e.target.value)}
                  label="Escalation Level"
                >
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="medium">Medium</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                </Select>
              </FormControl>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialogOpen(false)}>Cancel</Button>
          <Button 
            onClick={handleAcknowledgeSubmit} 
            variant="contained" 
            color="primary"
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SecurityOfficerDashboard; 