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
  Box
} from '@mui/material';

const Anomalies = () => {
  const [anomalies, setAnomalies] = useState([]);

  useEffect(() => {
    // Fetch anomalies from backend
    fetch('http://localhost:5000/api/anomalies')
      .then(response => response.json())
      .then(data => setAnomalies(data))
      .catch(error => console.error('Error fetching anomalies:', error));
  }, []);

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.9) return 'error';
    if (confidence >= 0.7) return 'warning';
    return 'info';
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box mb={3}>
        <Typography variant="h4" component="h1" gutterBottom>
          Detected Anomalies
        </Typography>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Time</TableCell>
              <TableCell>Camera</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Confidence</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {anomalies.map((anomaly) => (
              <TableRow key={anomaly.id}>
                <TableCell>{formatDateTime(anomaly.timestamp)}</TableCell>
                <TableCell>Camera {anomaly.cameraId}</TableCell>
                <TableCell>{anomaly.type}</TableCell>
                <TableCell>
                  <Chip
                    label={`${(anomaly.confidence * 100).toFixed(1)}%`}
                    color={getConfidenceColor(anomaly.confidence)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={anomaly.status}
                    color={anomaly.status === 'resolved' ? 'success' : 'warning'}
                    size="small"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
};

export default Anomalies; 