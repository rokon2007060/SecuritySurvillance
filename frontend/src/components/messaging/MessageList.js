import React, { useState } from 'react';
import {
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Typography,
  Chip,
  Box,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Collapse,
  Divider,
  Paper,
  Grid
} from '@mui/material';
import {
  Person as PersonIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  CheckCircle as CheckCircleIcon,
  Reply as ReplyIcon,
  AttachFile as AttachFileIcon,
  Image as ImageIcon,
  VideoLibrary as VideoIcon,
  AudioFile as AudioIcon,
  Description as DocumentIcon,
  Flag as PriorityIcon,
  Warning as EmergencyIcon,
  Announcement as CampaignIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';
import { format } from 'date-fns';
import DocumentViewer from './DocumentViewer';

const MessageList = ({ 
  messages, 
  onMessageRead, 
  onMessageAcknowledge, 
  onReply,
  onDelete,
  currentUserId, 
  currentUserRole,
  isSentView = false 
}) => {
  const [expandedMessage, setExpandedMessage] = useState(null);
  const [acknowledgeDialog, setAcknowledgeDialog] = useState({ open: false, messageId: null });
  const [acknowledgmentNote, setAcknowledmentNote] = useState('');
  const [documentViewer, setDocumentViewer] = useState({ open: false, attachment: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, messageId: null, messageSubject: '' });

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'critical': return 'error';
      case 'high': return 'warning';
      case 'normal': return 'primary';
      case 'low': return 'default';
      default: return 'default';
    }
  };

  const getMessageTypeIcon = (messageType) => {
    switch (messageType) {
      case 'emergency': return <EmergencyIcon color="error" />;
      case 'broadcast': return <CampaignIcon color="warning" />;
      case 'alert': return <PriorityIcon color="warning" />;
      case 'media': return <AttachFileIcon />;
      default: return <PersonIcon />;
    }
  };

  const getAttachmentIcon = (attachmentType) => {
    switch (attachmentType) {
      case 'image': return <ImageIcon color="primary" />;
      case 'video': return <VideoIcon color="primary" />;
      case 'audio': return <AudioIcon color="primary" />;
      case 'document': return <DocumentIcon color="primary" />;
      default: return <AttachFileIcon />;
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleExpandMessage = (messageId) => {
    if (expandedMessage === messageId) {
      setExpandedMessage(null);
    } else {
      setExpandedMessage(messageId);
      // Mark as read when expanded
      if (onMessageRead && !isSentView) {
        const message = messages.find(m => m._id === messageId);
        const currentUserRecipient = message?.recipients?.find(r => r.user._id === currentUserId);
        if (currentUserRecipient && !currentUserRecipient.readAt) {
          onMessageRead(messageId);
        }
      }
    }
  };

  const handleAcknowledge = () => {
    if (onMessageAcknowledge) {
      onMessageAcknowledge(acknowledgeDialog.messageId, acknowledgmentNote);
      setAcknowledgeDialog({ open: false, messageId: null });
      setAcknowledmentNote('');
    }
  };

  const isMessageUnread = (message) => {
    if (isSentView) return false;
    const currentUserRecipient = message.recipients?.find(r => r.user._id === currentUserId);
    return currentUserRecipient && !currentUserRecipient.readAt;
  };

  const isMessageAcknowledged = (message) => {
    const currentUserRecipient = message.recipients?.find(r => r.user._id === currentUserId);
    return currentUserRecipient && currentUserRecipient.acknowledgedAt;
  };

  const needsAcknowledgment = (message) => {
    return message.requiresAcknowledgment && !isMessageAcknowledged(message) && !isSentView;
  };

  const handleViewAttachment = (attachment) => {
    console.log('Opening attachment in viewer:', attachment);
    
    // Extract fileId from URL if needed
    let fileId = attachment.fileId;
    if (!fileId && attachment.url) {
      // Extract fileId from URL pattern /api/messages/attachment/:fileId
      const match = attachment.url.match(/\/api\/messages\/attachment\/([^\/]+)$/);
      if (match) {
        fileId = match[1];
      }
    }
    
    if (!fileId) {
      console.error('Unable to determine file ID for attachment:', attachment);
      alert('Unable to open attachment: File ID missing');
      return;
    }
    
    setDocumentViewer({
      open: true,
      attachment: {
        fileId,
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        size: attachment.size
      }
    });
  };

  const handleDeleteMessage = (messageId, messageSubject) => {
    setDeleteDialog({
      open: true,
      messageId,
      messageSubject
    });
  };

  const confirmDeleteMessage = () => {
    if (onDelete && deleteDialog.messageId) {
      onDelete(deleteDialog.messageId);
      setDeleteDialog({ open: false, messageId: null, messageSubject: '' });
    }
  };

  const canDeleteMessage = (message) => {
    // Admin can delete any message
    if (currentUserRole === 'admin') {
      return true;
    }
    // Regular users can only delete their own messages
    return message.sender?._id === currentUserId;
  };

  if (!messages || messages.length === 0) {
    return (
      <Box 
        display="flex" 
        justifyContent="center" 
        alignItems="center" 
        minHeight="200px"
        flexDirection="column"
      >
        <Typography variant="h6" color="textSecondary">
          No messages found
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {isSentView ? 'You haven\'t sent any messages yet' : 'Your inbox is empty'}
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <List>
        {messages.map((message, index) => {
          const isExpanded = expandedMessage === message._id;
          const isUnread = isMessageUnread(message);
          const needsAck = needsAcknowledgment(message);

          return (
            <React.Fragment key={message._id}>
              <ListItem
                sx={{
                  bgcolor: isUnread ? 'action.hover' : 'transparent',
                  borderLeft: isUnread ? '4px solid' : 'none',
                  borderLeftColor: isUnread ? 'primary.main' : 'transparent',
                  cursor: 'pointer',
                  '&:hover': {
                    bgcolor: 'action.hover'
                  }
                }}
                onClick={() => handleExpandMessage(message._id)}
              >
                <ListItemAvatar>
                  <Avatar sx={{ bgcolor: getPriorityColor(message.priority) + '.light' }}>
                    {getMessageTypeIcon(message.messageType)}
                  </Avatar>
                </ListItemAvatar>

                <ListItemText
                  primary={
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Typography 
                        variant="subtitle1" 
                        fontWeight={isUnread ? 'bold' : 'normal'}
                        noWrap
                        sx={{ maxWidth: '60%' }}
                      >
                        {message.subject}
                      </Typography>
                      <Box display="flex" alignItems="center" gap={1}>
                        {message.isUrgent && (
                          <Chip
                            label="URGENT"
                            color="error"
                            size="small"
                            variant="outlined"
                          />
                        )}
                        <Chip
                          label={message.priority}
                          color={getPriorityColor(message.priority)}
                          size="small"
                          variant="outlined"
                        />
                        <Typography variant="caption" color="textSecondary">
                          {format(new Date(message.sentAt), 'MMM dd, HH:mm')}
                        </Typography>
                      </Box>
                    </Box>
                  }
                  secondary={
                    <Box>
                      <Typography variant="body2" color="textSecondary" noWrap>
                        {isSentView ? 
                          `To: ${message.recipients?.map(r => r.user.username).join(', ')}` :
                          `From: ${message.sender?.username || 'System'}`
                        }
                      </Typography>
                      <Typography 
                        variant="body2" 
                        sx={{ 
                          mt: 0.5,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {message.content}
                      </Typography>
                      
                      {/* Status indicators */}
                      <Box display="flex" gap={1} mt={1} alignItems="center">
                        {needsAck && (
                          <Chip
                            label="Needs Acknowledgment"
                            color="warning"
                            size="small"
                            icon={<CheckCircleIcon />}
                          />
                        )}
                        {message.attachments && message.attachments.length > 0 && (
                          <Chip
                            label={`${message.attachments.length} attachments`}
                            size="small"
                            icon={<AttachFileIcon />}
                          />
                        )}
                        {message.isBroadcast && (
                          <Chip
                            label="Broadcast"
                            color="info"
                            size="small"
                            icon={<CampaignIcon />}
                          />
                        )}
                      </Box>
                    </Box>
                  }
                />

                <IconButton>
                  {isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                </IconButton>
              </ListItem>

              {/* Expanded message content */}
              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                <Paper sx={{ m: 2, p: 2 }} elevation={1}>
                  <Grid container spacing={2}>
                    {/* Message details */}
                    <Grid item xs={12}>
                      <Typography variant="h6" gutterBottom>
                        {message.subject}
                      </Typography>
                      <Typography variant="body1" paragraph>
                        {message.content}
                      </Typography>
                    </Grid>

                    {/* Attachments */}
                    {message.attachments && message.attachments.length > 0 && (
                      <Grid item xs={12}>
                        <Typography variant="subtitle2" gutterBottom>
                          Attachments:
                        </Typography>
                        <Box display="flex" flexWrap="wrap" gap={1}>
                          {message.attachments.map((attachment, idx) => (
                            <Chip
                              key={idx}
                              icon={getAttachmentIcon(attachment.type)}
                              label={`${attachment.originalName} (${formatFileSize(attachment.size)})`}
                              variant="outlined"
                              clickable
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleViewAttachment(attachment);
                              }}
                            />
                          ))}
                        </Box>
                      </Grid>
                    )}

                    {/* Message metadata */}
                    <Grid item xs={12}>
                      <Divider sx={{ my: 1 }} />
                      <Box display="flex" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" color="textSecondary">
                          {isSentView ? 
                            `Sent to ${message.recipients?.length || 0} recipient(s)` :
                            `From: ${message.sender?.username || 'System'}`
                          } • {format(new Date(message.sentAt), 'PPpp')}
                        </Typography>

                        {/* Action buttons */}
                        <Box display="flex" gap={1}>
                          {needsAck && (
                            <Button
                              size="small"
                              variant="contained"
                              color="primary"
                              startIcon={<CheckCircleIcon />}
                              onClick={(e) => {
                                e.stopPropagation();
                                setAcknowledgeDialog({ open: true, messageId: message._id });
                              }}
                            >
                              Acknowledge
                            </Button>
                          )}
                          
                          {!isSentView && onReply && (
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<ReplyIcon />}
                              onClick={(e) => {
                                e.stopPropagation();
                                onReply(message);
                              }}
                            >
                              Reply
                            </Button>
                          )}

                          {canDeleteMessage(message) && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={<DeleteIcon />}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteMessage(message._id, message.subject);
                              }}
                            >
                              Delete
                            </Button>
                          )}
                        </Box>
                      </Box>
                    </Grid>

                    {/* Related information */}
                    {(message.cameraId || message.location) && (
                      <Grid item xs={12}>
                        <Divider sx={{ my: 1 }} />
                        <Typography variant="subtitle2" gutterBottom>
                          Related Information:
                        </Typography>
                        {message.cameraId && (
                          <Typography variant="body2" color="textSecondary">
                            📹 Camera: {message.cameraId.name} ({message.cameraId.location})
                          </Typography>
                        )}
                        {message.location && (
                          <Typography variant="body2" color="textSecondary">
                            📍 Location: {message.location}
                          </Typography>
                        )}
                      </Grid>
                    )}
                  </Grid>
                </Paper>
              </Collapse>

              {index < messages.length - 1 && <Divider />}
            </React.Fragment>
          );
        })}
      </List>

      {/* Acknowledgment Dialog */}
      <Dialog
        open={acknowledgeDialog.open}
        onClose={() => setAcknowledgeDialog({ open: false, messageId: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Acknowledge Message</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="textSecondary" gutterBottom>
            Please confirm that you have read and understood this message. You can optionally add a note.
          </Typography>
          <TextField
            autoFocus
            margin="dense"
            label="Acknowledgment Note (Optional)"
            fullWidth
            multiline
            rows={3}
            variant="outlined"
            value={acknowledgmentNote}
            onChange={(e) => setAcknowledmentNote(e.target.value)}
            placeholder="Add any comments or notes about this message..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAcknowledgeDialog({ open: false, messageId: null })}>
            Cancel
          </Button>
          <Button onClick={handleAcknowledge} variant="contained" color="primary" sx={{ color: '#FFFFFF' }}>
            Acknowledge
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, messageId: null, messageSubject: '' })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Delete Message</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="textSecondary" gutterBottom>
            Are you sure you want to delete this message? This action cannot be undone.
          </Typography>
          {deleteDialog.messageSubject && (
            <Typography variant="body1" sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
              <strong>Subject:</strong> {deleteDialog.messageSubject}
            </Typography>
          )}
          {currentUserRole === 'admin' && (
            <Typography variant="caption" color="warning.main" sx={{ mt: 2, display: 'block' }}>
              ⚠️ As an admin, you can delete any message in the system.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, messageId: null, messageSubject: '' })}>
            Cancel
          </Button>
          <Button onClick={confirmDeleteMessage} variant="contained" color="error" sx={{ color: '#FFFFFF' }}>
            Delete Message
          </Button>
        </DialogActions>
      </Dialog>

      {/* Document Viewer */}
      <DocumentViewer
        open={documentViewer.open}
        onClose={() => setDocumentViewer({ open: false, attachment: null })}
        attachment={documentViewer.attachment}
      />
    </>
  );
};

export default MessageList; 