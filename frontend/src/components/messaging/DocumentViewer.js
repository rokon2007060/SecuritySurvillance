import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
  IconButton,
  Toolbar,
  Alert
} from '@mui/material';
import {
  Close as CloseIcon,
  Download as DownloadIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  CenterFocusStrong as ResetZoomIcon
} from '@mui/icons-material';
import messagingService from '../../services/messagingService';

const DocumentViewer = ({ 
  open, 
  onClose, 
  attachment, // { fileId, originalName, mimeType, size }
}) => {
  const [loading, setLoading] = useState(false);
  const [fileData, setFileData] = useState(null);
  const [error, setError] = useState(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (open && attachment) {
      loadFile();
    }
    // Reset state when modal closes or attachment is null
    if (!open || !attachment) {
      setFileData(null);
      setError(null);
      setLoading(false);
      setZoom(1);
    }
  }, [open, attachment]);

  // Cleanup effect for blob URLs
  useEffect(() => {
    return () => {
      if (fileData?.url) {
        window.URL.revokeObjectURL(fileData.url);
      }
    };
  }, [fileData?.url]);

  const loadFile = async () => {
    if (!attachment) {
      return;
    }
    
    setLoading(true);
    setError(null);
    setFileData(null);

    try {
      const data = await messagingService.downloadAttachment(
        attachment.fileId, 
        attachment.originalName, 
        attachment.mimeType
      );
      setFileData(data);
    } catch (error) {
      console.error('Error loading file:', error);
      setError('Failed to load attachment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (fileData) {
      const link = document.createElement('a');
      link.href = fileData.url;
      link.download = fileData.originalName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleClose = () => {
    // Cleanup state before closing
    setFileData(null);
    setError(null);
    setLoading(false);
    setZoom(1); // Reset zoom level
    onClose();
  };

  const handleZoomIn = () => {
    if (zoom < 3) {
      setZoom(zoom * 1.2);
    }
  };

  const handleZoomOut = () => {
    if (zoom > 0.5) {
      setZoom(zoom / 1.2);
    }
  };

  const handleZoomReset = () => {
    setZoom(1);
  };

  const renderFileContent = () => {
    // Early return if no attachment
    if (!attachment) {
      return (
        <Box minHeight="300px" display="flex" alignItems="center" justifyContent="center">
          <Typography color="textSecondary">No attachment selected</Typography>
        </Box>
      );
    }

    if (loading) {
      return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="300px">
          <CircularProgress />
          <Typography variant="body2" sx={{ ml: 2 }}>
            Loading attachment...
          </Typography>
        </Box>
      );
    }

    if (error) {
      return (
        <Box minHeight="300px" display="flex" alignItems="center" justifyContent="center">
          <Alert severity="error" action={
            <Button color="inherit" size="small" onClick={loadFile}>
              Retry
            </Button>
          }>
            {error}
          </Alert>
        </Box>
      );
    }

    if (!fileData) {
      return (
        <Box minHeight="300px" display="flex" alignItems="center" justifyContent="center">
          <Typography color="textSecondary">No file data available</Typography>
        </Box>
      );
    }

    const { mimeType, url } = fileData;

    // Handle different file types
    if (mimeType.startsWith('image/')) {
      const scaledWidth = zoom > 1 ? `${zoom * 100}%` : 'auto';
      const scaledHeight = zoom > 1 ? `${zoom * 100}%` : 'auto';
      
      return (
        <Box 
          sx={{ 
            height: '70vh',
            width: '100%',
            overflow: 'auto',
            backgroundColor: '#f5f5f5',
            position: 'relative'
          }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              minHeight: '100%',
              minWidth: '100%',
              padding: zoom > 1 ? 2 : 0,
              // Create space for scaled content
              width: zoom > 1 ? `${Math.max(100, zoom * 100)}%` : '100%',
              height: zoom > 1 ? `${Math.max(100, zoom * 100)}%` : '100%'
            }}
          >
            <img 
              src={url} 
              alt={attachment?.originalName || 'Attachment'}
              style={{ 
                maxWidth: zoom <= 1 ? '100%' : 'none',
                maxHeight: zoom <= 1 ? '100%' : 'none',
                width: zoom > 1 ? scaledWidth : 'auto',
                height: zoom > 1 ? scaledHeight : 'auto',
                objectFit: 'contain',
                transition: 'all 0.3s ease',
                cursor: zoom > 1 ? 'move' : 'default',
                userSelect: 'none'
              }}
              draggable={false}
            />
          </Box>
        </Box>
      );
    }

    if (mimeType === 'application/pdf') {
      return (
        <Box sx={{ height: '70vh', width: '100%' }}>
          <embed
            src={url}
            type="application/pdf"
            width="100%"
            height="100%"
            style={{ border: 'none' }}
          />
        </Box>
      );
    }

    if (mimeType.startsWith('video/')) {
      return (
        <Box display="flex" justifyContent="center" p={2}>
          <video 
            controls 
            style={{ maxWidth: '100%', maxHeight: '70vh' }}
            preload="metadata"
          >
            <source src={url} type={mimeType} />
            Your browser does not support video playback.
          </video>
        </Box>
      );
    }

    if (mimeType.startsWith('audio/')) {
      return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px" p={2}>
          <audio controls style={{ width: '100%' }}>
            <source src={url} type={mimeType} />
            Your browser does not support audio playback.
          </audio>
        </Box>
      );
    }

    if (mimeType.startsWith('text/') || mimeType.includes('document')) {
      return (
        <Box sx={{ height: '70vh', width: '100%' }}>
          <embed
            src={url}
            width="100%"
            height="100%"
            style={{ border: 'none' }}
          />
        </Box>
      );
    }

    // Default: show download option for unsupported types
    return (
      <Box 
        display="flex" 
        flexDirection="column" 
        alignItems="center" 
        justifyContent="center" 
        minHeight="300px"
        p={4}
      >
        <Typography variant="h6" gutterBottom>
          Preview not available
        </Typography>
        <Typography variant="body2" color="textSecondary" gutterBottom>
          File type: {mimeType}
        </Typography>
        <Button
          variant="contained"
          startIcon={<DownloadIcon />}
          onClick={handleDownload}
          sx={{ mt: 2 }}
        >
          Download File
        </Button>
      </Box>
    );
  };

  const canZoom = fileData?.mimeType?.startsWith('image/');

  // Don't render if no attachment is provided
  if (!attachment && open) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: { height: '90vh' }
      }}
    >
      <DialogTitle>
        <Toolbar sx={{ px: 0 }}>
          <Box flex={1}>
            <Typography variant="h6" noWrap>
              {attachment?.originalName || 'Attachment'}
            </Typography>
            {attachment && (
              <Typography variant="caption" color="textSecondary">
                {attachment.mimeType} • {Math.round((attachment.size || 0) / 1024)} KB
              </Typography>
            )}
          </Box>
          
          {/* Zoom controls for images */}
          {canZoom && (
            <Box display="flex" alignItems="center" gap={0.5}>
              <Typography variant="caption" color="textSecondary" sx={{ mr: 1 }}>
                {Math.round(zoom * 100)}%
              </Typography>
              <IconButton 
                onClick={handleZoomOut} 
                disabled={zoom <= 0.5}
                size="small"
                title="Zoom Out"
              >
                <ZoomOutIcon />
              </IconButton>
              <IconButton 
                onClick={handleZoomReset}
                size="small" 
                title="Reset Zoom"
                disabled={zoom === 1}
              >
                <ResetZoomIcon />
              </IconButton>
              <IconButton 
                onClick={handleZoomIn} 
                disabled={zoom >= 3}
                size="small"
                title="Zoom In"
              >
                <ZoomInIcon />
              </IconButton>
            </Box>
          )}
          
          <IconButton onClick={handleClose}>
            <CloseIcon />
          </IconButton>
        </Toolbar>
      </DialogTitle>

      <DialogContent sx={{ p: 0, overflow: 'hidden' }}>
        {renderFileContent()}
      </DialogContent>

      <DialogActions>
        {fileData && (
          <Button
            startIcon={<DownloadIcon />}
            onClick={handleDownload}
          >
            Download
          </Button>
        )}
        <Button onClick={handleClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DocumentViewer; 