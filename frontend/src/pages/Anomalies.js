import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Alert,
  CircularProgress
} from '@mui/material';
import axios from 'axios';

const Anomalies = () => {
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnomalies = async () => {
      try {
        setLoading(true);
        // Get auth token
        const token = localStorage.getItem('token');
        
        // Fetch anomalies from backend with proper auth
        const response = await axios.get('http://localhost:5000/api/anomalies', {
          headers: {
            'x-auth-token': token
          }
        });
        
        // Enhanced error handling for response data
        if (Array.isArray(response.data)) {
        setAnomalies(response.data);
        } else if (response.data && Array.isArray(response.data.anomalies)) {
          setAnomalies(response.data.anomalies);
        } else {
          // If neither, set empty array and log error
          console.error('Unexpected response format:', response.data);
          setAnomalies([]);
          setError('Received unexpected data format from server');
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error fetching anomalies:', error);
        setError(error.message || 'Failed to fetch anomalies');
        setAnomalies([]); // Ensure anomalies is an array even on error
        setLoading(false);
      }
    };
    
    fetchAnomalies();
  }, []);

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.9) return 'error';
    if (confidence >= 0.7) return 'warning';
    return 'info';
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString();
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

  // Ensure anomalies is an array before rendering
  const anomaliesToRender = Array.isArray(anomalies) ? anomalies : [];

  return (
    <Container sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Anomaly Detections
      </Typography>
      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Camera</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Time</TableCell>
                <TableCell>Confidence</TableCell>
                <TableCell>Severity</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {anomaliesToRender.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    No anomalies found
                  </TableCell>
                </TableRow>
              ) : (
                anomaliesToRender.map((anomaly) => (
                  <TableRow key={anomaly._id}>
                    <TableCell>{anomaly.type}</TableCell>
                    <TableCell>{anomaly.cameraName}</TableCell>
                    <TableCell>{anomaly.location}</TableCell>
                    <TableCell>{formatDateTime(anomaly.timestamp)}</TableCell>
                    <TableCell>
                      <Chip 
                        label={`${(anomaly.confidence * 100).toFixed(1)}%`}
                        color={getConfidenceColor(anomaly.confidence)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={anomaly.severityLevel}
                        color={anomaly.severityLevel === 'high' ? 'error' : 
                              anomaly.severityLevel === 'medium' ? 'warning' : 'success'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip 
                        label={anomaly.status}
                        color={anomaly.status === 'new' ? 'error' :
                              anomaly.status === 'reviewing' ? 'warning' :
                              anomaly.status === 'confirmed' ? 'primary' :
                              anomaly.status === 'resolved' ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
};

export default Anomalies; 