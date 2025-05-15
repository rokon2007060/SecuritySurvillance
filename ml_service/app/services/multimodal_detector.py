import cv2
import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import os
import logging
import soundfile as sf
import io
from collections import deque
from app.services.violence_detector import ViolenceDetector

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('MultimodalDetector')

class MultimodalDetector:
    """
    Multimodal detector that combines video and audio analysis for more 
    robust anomaly detection in security surveillance systems.
    """
    
    def __init__(self):
        # Initialize the video-based violence detector
        self.violence_detector = ViolenceDetector()
        
        # Initialize audio-specific parameters
        self.audio_confidence_threshold = 0.6
        self.audio_classes_of_interest = [
            'Gunshot, gunfire', 
            'Explosion', 
            'Screaming', 
            'Shatter', 
            'Breaking', 
            'Emergency vehicle',
            'Siren', 
            'Fire alarm',
            'Glass'
        ]
        
        # Mapping from audio classes to anomaly types
        self.audio_to_anomaly_mapping = {
            'Gunshot, gunfire': 'weapon',
            'Explosion': 'weapon',
            'Screaming': 'distress',
            'Shatter': 'object_removed',
            'Breaking': 'object_removed',
            'Emergency vehicle': 'distress',
            'Siren': 'distress',
            'Fire alarm': 'distress',
            'Glass': 'object_removed'
        }
        
        # Mapping to severity levels
        self.audio_to_severity_mapping = {
            'Gunshot, gunfire': 'critical',
            'Explosion': 'critical',
            'Screaming': 'high',
            'Shatter': 'medium',
            'Breaking': 'medium',
            'Emergency vehicle': 'medium',
            'Siren': 'medium',
            'Fire alarm': 'high',
            'Glass': 'medium'
        }
        
        logger.info("Multimodal detector initialized successfully")
    
    def process_data(self, frames, audio_data=None, camera_id="default", zone=None):
        """
        Process both video frames and audio data for comprehensive anomaly detection.
        
        Args:
            frames: List of video frames
            audio_data: Optional audio data as bytes or numpy array
            camera_id: Camera identifier
            zone: Optional zone information
            
        Returns:
            Combined detection results from video and audio analysis
        """
        logger.info(f"Processing multimodal data for camera {camera_id}")
        
        # Process video frames
        video_anomaly, video_confidence, video_type, bbox, video_severity, video_event = \
            self.violence_detector.process_frame_batch(frames, camera_id, zone)
            
        # Initialize audio results
        audio_anomaly = False
        audio_confidence = 0.0
        audio_type = None
        audio_severity = "low"
        
        # Process audio if provided
        if audio_data is not None:
            try:
                audio_anomaly, audio_confidence, audio_type, audio_severity = self.process_audio(audio_data)
                logger.info(f"Audio analysis results: anomaly={audio_anomaly}, type={audio_type}, confidence={audio_confidence}")
            except Exception as e:
                logger.error(f"Error processing audio data: {e}")
        
        # Combine results - use the higher confidence detection
        if audio_anomaly and audio_confidence > video_confidence:
            logger.info(f"Using audio detection result: {audio_type} with confidence {audio_confidence}")
            return (
                True,
                audio_confidence,
                audio_type,
                bbox,  # Use video bounding box even for audio detection
                audio_severity,
                self.violence_detector.event_type_mapping.get(audio_type, "emergency")
            )
        else:
            # Use video detection results
            return (
                video_anomaly,
                video_confidence,
                video_type,
                bbox,
                video_severity,
                video_event
            )
    
    def process_audio(self, audio_data):
        """
        Process audio data to detect anomalous sounds.
        
        Args:
            audio_data: Audio data as bytes or numpy array
            
        Returns:
            Tuple of (is_anomaly, confidence, anomaly_type, severity)
        """
        # Convert audio bytes to numpy if needed
        if isinstance(audio_data, bytes):
            try:
                # Load audio bytes
                audio_np, sample_rate = sf.read(io.BytesIO(audio_data))
            except Exception as e:
                logger.error(f"Error reading audio bytes: {e}")
                return False, 0.0, None, "low"
        else:
            audio_np = audio_data
        
        # Use the violence detector's audio model
        if self.violence_detector.audio_model is None:
            logger.error("Audio model not initialized")
            return False, 0.0, None, "low"
        
        try:
            # Process audio with YAMNet
            scores, embeddings, spectrogram = self.violence_detector.audio_model(audio_np)
            class_scores = tf.reduce_mean(scores, axis=0).numpy()
            
            # Get top class and score
            class_names = self.violence_detector.audio_model.class_names
            top_class_idx = np.argmax(class_scores)
            top_score = class_scores[top_class_idx]
            top_class = class_names[top_class_idx].decode('utf-8')
            
            logger.info(f"Detected audio class: {top_class} with score {top_score}")
            
            # Check if the detected sound is in our classes of interest
            if top_class in self.audio_classes_of_interest and top_score > self.audio_confidence_threshold:
                # Map to anomaly type
                anomaly_type = self.audio_to_anomaly_mapping.get(top_class, "distress")
                severity = self.audio_to_severity_mapping.get(top_class, "medium")
                
                return True, float(top_score), anomaly_type, severity
            
            return False, float(top_score), None, "low"
            
        except Exception as e:
            logger.error(f"Error in audio processing: {e}")
            return False, 0.0, None, "low"
    
    def get_supported_anomaly_types(self):
        """
        Get all supported anomaly types from both video and audio analysis.
        """
        # Combine video and audio-specific anomaly types
        video_types = self.violence_detector.get_supported_anomaly_types()
        audio_types = list(self.audio_to_anomaly_mapping.values())
        
        # Remove duplicates
        all_types = list(set(video_types + audio_types))
        return all_types 