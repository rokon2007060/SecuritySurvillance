const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { GridFSBucket } = require('mongodb');
const VideoRecording = require('../models/VideoRecording');
const config = require('../config/config');

class VideoStorageService {
  constructor() {
    this.bucket = null;
    this.initializeGridFS();
  }

  /**
   * Initialize GridFS bucket for video storage
   */
  initializeGridFS() {
    try {
      const db = mongoose.connection.db;
      this.bucket = new GridFSBucket(db, { bucketName: 'videoRecordings' });
      console.log('✅ GridFS bucket initialized for video storage');
    } catch (error) {
      console.error('❌ Error initializing GridFS bucket:', error);
    }
  }

  /**
   * Store video file in GridFS and local storage
   * 
   * @param {ReadableStream} fileStream - Video file stream
   * @param {Object} metadata - Video metadata
   * @returns {Promise<Object>} - File storage info
   */
  async storeVideoInGridFS(fileStream, metadata) {
    try {
      const { cameraId, segmentNumber, startTime, endTime, duration, format } = metadata;
      
      // Create filename
      const timestamp = new Date(startTime).toISOString().replace(/[:.]/g, '-');
      const filename = `camera_${cameraId}_segment_${segmentNumber}_${timestamp}.${format}`;
      
      // Store in GridFS
      const uploadStream = this.bucket.openUploadStream(filename, {
        metadata: {
          cameraId,
          segmentNumber,
          startTime,
          endTime,
          duration,
          format,
          ...metadata
        }
      });

      // Pipe file stream to GridFS
      fileStream.pipe(uploadStream);

      return new Promise((resolve, reject) => {
        uploadStream.on('finish', async (file) => {
          try {
            // Also store locally for backup
            const localPath = await this.storeVideoLocally(fileStream, filename, metadata);
            
            resolve({
              fileId: file._id,
              filename: file.filename,
              localPath,
              size: file.length,
              metadata: file.metadata
            });
          } catch (error) {
            reject(error);
          }
        });

        uploadStream.on('error', (error) => {
          reject(error);
        });
      });

    } catch (error) {
      console.error('❌ Error storing video in GridFS:', error);
      throw error;
    }
  }

  /**
   * Store video file locally as backup
   * 
   * @param {ReadableStream} fileStream - Video file stream
   * @param {string} filename - Filename
   * @param {Object} metadata - Video metadata
   * @returns {Promise<string>} - Local file path
   */
  async storeVideoLocally(fileStream, filename, metadata) {
    try {
      const { cameraId } = metadata;
      
      // Create local storage directory - convert ObjectId to string
      const cameraIdString = cameraId.toString();
      const localDir = path.join(__dirname, '../uploads/recordings', cameraIdString);
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }

      const localPath = path.join(localDir, filename);
      
      // Create write stream
      const writeStream = fs.createWriteStream(localPath);
      
      // Pipe file stream to local file
      fileStream.pipe(writeStream);

      return new Promise((resolve, reject) => {
        writeStream.on('finish', () => {
          resolve(localPath);
        });

        writeStream.on('error', (error) => {
          reject(error);
        });
      });

    } catch (error) {
      console.error('❌ Error storing video locally:', error);
      throw error;
    }
  }

  /**
   * Get video file stream from GridFS
   * 
   * @param {string} fileId - GridFS file ID
   * @returns {Promise<ReadableStream>} - Video file stream
   */
  async getVideoStream(fileId) {
    try {
      const downloadStream = this.bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));
      return downloadStream;
    } catch (error) {
      console.error('❌ Error getting video stream:', error);
      throw error;
    }
  }

  /**
   * Get video file info from GridFS
   * 
   * @param {string} fileId - GridFS file ID
   * @returns {Promise<Object>} - File info
   */
  async getVideoInfo(fileId) {
    try {
      const files = await this.bucket.find({ _id: new mongoose.Types.ObjectId(fileId) }).toArray();
      return files[0] || null;
    } catch (error) {
      console.error('❌ Error getting video info:', error);
      throw error;
    }
  }

  /**
   * Delete video recording from GridFS and local storage
   * 
   * @param {string} recordingId - Recording ID
   * @returns {Promise<boolean>} - Success indicator
   */
  async deleteRecording(recordingId) {
    try {
      // Get recording info
      const recording = await VideoRecording.findById(recordingId);
      if (!recording) {
        throw new Error('Recording not found');
      }

      // Delete from GridFS
      await this.bucket.delete(new mongoose.Types.ObjectId(recording.fileId));

      // Delete local file if exists
      if (recording.filePath && fs.existsSync(recording.filePath)) {
        fs.unlinkSync(recording.filePath);
      }

      // Delete recording record
      await VideoRecording.findByIdAndDelete(recordingId);

      console.log(`✅ Deleted recording ${recordingId}`);
      return true;

    } catch (error) {
      console.error('❌ Error deleting recording:', error);
      return false;
    }
  }

  /**
   * Clean up old recordings based on retention policy
   * 
   * @param {number} retentionHours - Hours to keep recordings
   * @returns {Promise<number>} - Number of deleted recordings
   */
  async cleanupOldRecordings(retentionHours = 2) {
    try {
      const cutoffTime = new Date(Date.now() - (retentionHours * 60 * 60 * 1000));
      
      // Find old recordings
      const oldRecordings = await VideoRecording.find({
        startTime: { $lt: cutoffTime },
        status: 'available'
      });

      let deletedCount = 0;

      for (const recording of oldRecordings) {
        try {
          await this.deleteRecording(recording._id.toString());
          deletedCount++;
        } catch (error) {
          console.error(`❌ Error deleting old recording ${recording._id}:`, error);
        }
      }

      console.log(`🗑️ Cleaned up ${deletedCount} old recordings`);
      return deletedCount;

    } catch (error) {
      console.error('❌ Error cleaning up old recordings:', error);
      return 0;
    }
  }

  /**
   * Get storage statistics
   * 
   * @returns {Promise<Object>} - Storage statistics
   */
  async getStorageStats() {
    try {
      const totalRecordings = await VideoRecording.countDocuments({ status: 'available' });
      const totalSize = await VideoRecording.aggregate([
        { $match: { status: 'available' } },
        { $group: { _id: null, totalSize: { $sum: '$size' } } }
      ]);

      const stats = {
        totalRecordings,
        totalSize: totalSize[0]?.totalSize || 0,
        totalSizeFormatted: this.formatBytes(totalSize[0]?.totalSize || 0)
      };

      return stats;

    } catch (error) {
      console.error('❌ Error getting storage stats:', error);
      return { totalRecordings: 0, totalSize: 0, totalSizeFormatted: '0 Bytes' };
    }
  }

  /**
   * Format bytes to human readable format
   * 
   * @param {number} bytes - Bytes to format
   * @returns {string} - Formatted size
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// Create singleton instance
const videoStorageService = new VideoStorageService();

module.exports = videoStorageService; 