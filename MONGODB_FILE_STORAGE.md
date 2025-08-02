# MongoDB GridFS File Storage System

## Overview
The messaging system now stores all document attachments in **MongoDB Atlas** using **GridFS** instead of the local file system. This provides better scalability, backup, and cloud compatibility.

## How It Works

### 1. File Upload Process
```javascript
// Files are uploaded via multipart/form-data
POST /api/messages
Content-Type: multipart/form-data

// Multer processes files in memory
const storage = multer.memoryStorage();

// Files are stored in GridFS
const bucket = new GridFSBucket(mongoose.connection.db, {
  bucketName: 'messageAttachments'
});
```

### 2. File Storage Location
- **Previous**: Local filesystem (`backend/uploads/messages/`)
- **Current**: MongoDB Atlas GridFS collection (`messageAttachments`)

### 3. File Metadata in Message Document
```javascript
{
  "_id": "message_id",
  "attachments": [
    {
      "type": "document",
      "filename": "1642435423789-123456789-report.pdf",
      "originalName": "security-report.pdf",
      "mimeType": "application/pdf",
      "size": 245760,
      "fileId": "gridfs_file_id", // GridFS Object ID
      "url": "http://localhost:5000/api/messages/attachment/gridfs_file_id"
    }
  ]
}
```

### 4. File Access
- **Previous**: Static file serving (`/uploads/messages/filename`)
- **Current**: Database endpoint (`/api/messages/attachment/:fileId`)

## Benefits

### ✅ Cloud Ready
- Files stored in MongoDB Atlas (cloud database)
- No local file system dependencies
- Better for containerized deployments

### ✅ Scalability
- GridFS handles files larger than 16MB BSON limit
- Automatic chunking for large files
- Database-level backup and replication

### ✅ Security
- Files served through authenticated endpoints
- Access control through API middleware
- No direct file system access

### ✅ Consistency
- Files and metadata in same database
- ACID transactions for file operations
- Easier backup and restore

## API Endpoints

### Upload File (via Message)
```http
POST /api/messages
Authorization: Bearer <token>
Content-Type: multipart/form-data

{
  "subject": "Security Report",
  "content": "Please review attached documents",
  "recipients": ["user_id"],
  "attachments": [file1, file2] // Files in FormData
}
```

### Download File
```http
GET /api/messages/attachment/:fileId
Authorization: Bearer <token>

Response:
- Content-Type: application/pdf (or original MIME type)
- Content-Disposition: inline; filename="original-name.pdf"
- File content as binary stream
```

## Storage Collections

### 1. `messages` Collection
```javascript
{
  "_id": ObjectId("..."),
  "subject": "Document Review",
  "attachments": [
    {
      "fileId": ObjectId("gridfs_file_id"),
      "originalName": "report.pdf",
      "url": "/api/messages/attachment/gridfs_file_id"
    }
  ]
}
```

### 2. `messageAttachments.files` Collection (GridFS)
```javascript
{
  "_id": ObjectId("gridfs_file_id"),
  "filename": "1642435423789-123456789-report.pdf",
  "chunkSize": 261120,
  "length": 245760,
  "uploadDate": ISODate("2025-07-19T06:30:00.000Z"),
  "metadata": {
    "originalName": "security-report.pdf",
    "mimeType": "application/pdf",
    "messageId": "message_id"
  }
}
```

### 3. `messageAttachments.chunks` Collection (GridFS)
```javascript
{
  "_id": ObjectId("chunk_id"),
  "files_id": ObjectId("gridfs_file_id"),
  "n": 0,
  "data": BinData(...) // File content chunks
}
```

## File Types Supported
- **Documents**: PDF, DOC, DOCX, TXT
- **Images**: JPEG, JPG, PNG, GIF
- **Videos**: MP4, MOV, AVI
- **Audio**: MP3, WAV

## Configuration
```javascript
// GridFS Configuration
const bucket = new GridFSBucket(mongoose.connection.db, {
  bucketName: 'messageAttachments'
});

// File Limits
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB per file
    files: 5 // Max 5 files per message
  }
});
```

## Migration Notes
- Old files in `backend/uploads/messages/` are no longer served
- New uploads automatically go to MongoDB GridFS
- URLs changed from `/uploads/messages/file` to `/api/messages/attachment/:fileId`
- Frontend updated to handle new URL format

## Testing
```bash
# Test file upload
curl -X POST http://localhost:5000/api/messages \
  -H "Authorization: Bearer <token>" \
  -F "attachments=@test-file.pdf" \
  -F "subject=Test Message" \
  -F "content=Testing MongoDB storage" \
  -F "recipients=[\"user_id\"]"

# Test file download
curl -H "Authorization: Bearer <token>" \
  http://localhost:5000/api/messages/attachment/<fileId>
``` 