import React from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Typography
} from '@mui/material';
import { Person as PersonIcon, Chat as ChatIcon } from '@mui/icons-material';

const ConversationView = ({ conversations, onConversationSelect, currentUserId }) => {
  if (!conversations || conversations.length === 0) {
    return (
      <Box 
        display="flex" 
        justifyContent="center" 
        alignItems="center" 
        minHeight="300px"
        flexDirection="column"
      >
        <ChatIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
        <Typography variant="h6" color="textSecondary">
          No conversations yet
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Start a conversation by sending a message
        </Typography>
      </Box>
    );
  }

  return (
    <List>
      {conversations.map((conversation, index) => {
        const otherUser = conversation.otherUser?.[0];
        const lastMessage = conversation.lastMessage;
        
        return (
          <ListItem 
            key={index}
            button
            onClick={() => onConversationSelect && onConversationSelect(conversation)}
          >
            <ListItemAvatar>
              <Avatar>
                <PersonIcon />
              </Avatar>
            </ListItemAvatar>
            <ListItemText
              primary={otherUser?.username || 'Unknown User'}
              secondary={lastMessage?.content?.substring(0, 60) + '...' || 'No messages'}
            />
          </ListItem>
        );
      })}
    </List>
  );
};

export default ConversationView; 