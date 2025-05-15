import cv2
import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import os
from collections import deque
import logging
import tempfile
import time
import threading
import json
import pickle
from datetime import datetime, timedelta
import librosa
import soundfile as sf
import imagehash
from PIL import Image

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ViolenceDetector')

class ViolenceDetector:
    def __init__(self):
        # Initialize frame buffer for temporal processing
        self.frame_buffer = deque(maxlen=16)  # MoviNet requires 16 frames
        
        # Create a dictionary to keep track of camera-specific frame buffers
        self.camera_frame_buffers = {}
        
        # Create camera-specific temporal smoothing for confidence scores
        self.camera_confidence_history = {}
        
        # Default threshold for anomaly detection
        self.threshold = 0.5  
        
        # Zone-specific configurations
        self.zone_configs = {}
        
        # Time-based context configurations
        self.time_contexts = {
            'morning': {'start': 5, 'end': 11, 'threshold_adjust': -0.1},
            'day': {'start': 11, 'end': 17, 'threshold_adjust': -0.05},
            'evening': {'start': 17, 'end': 22, 'threshold_adjust': 0},
            'night': {'start': 22, 'end': 5, 'threshold_adjust': 0.1}
        }
        
        # Expanded classes for anomaly detection with class mapping
        self.anomaly_classes = {
            'fighting': 0,
            'punching': 1, 
            'kicking': 2,
            'pushing': 3,
            'slapping': 4,
            'running': 5,
            'falling': 6,
            'loitering': 7,
            'unauthorized_access': 8,
            'distress': 9,
            'crowd_gathering': 10,
            'masked_face': 11,
            'vehicle_hijacking': 12,
            'object_left': 13,
            'object_removed': 14,
            'weapon': 15
        }
        
        # Reverse mapping for prediction results
        self.index_to_class = {v: k for k, v in self.anomaly_classes.items()}
        
        # Map anomaly types to severity levels
        self.severity_mapping = {
            'fighting': 'high',
            'punching': 'high',
            'kicking': 'high',
            'pushing': 'medium',
            'slapping': 'medium',
            'running': 'low',
            'falling': 'medium',
            'loitering': 'low',
            'unauthorized_access': 'high',
            'distress': 'high',
            'crowd_gathering': 'medium',
            'masked_face': 'medium',
            'vehicle_hijacking': 'critical',
            'object_left': 'low',
            'object_removed': 'medium',
            'weapon': 'critical'
        }
        
        # Map anomaly types to event types
        self.event_type_mapping = {
            'fighting': 'violence',
            'punching': 'violence',
            'kicking': 'violence',
            'pushing': 'violence',
            'slapping': 'violence',
            'running': 'unusual_behavior',
            'falling': 'accident',
            'loitering': 'suspicious_behavior',
            'unauthorized_access': 'security_breach',
            'distress': 'emergency',
            'crowd_gathering': 'unusual_behavior',
            'masked_face': 'suspicious_behavior',
            'vehicle_hijacking': 'emergency',
            'object_left': 'suspicious_behavior',
            'object_removed': 'theft',
            'weapon': 'emergency'
        }
        
        # Initialize specialized detectors for certain anomaly types
        self.face_detector = None  # Lazy init when needed
        self.crowd_detector = None # Lazy init when needed
        self.object_detector = None # Lazy init when needed
        
        # Audio model for sound detection (YAMNet)
        self.audio_model = None
        
        # For self-learning feedback loop
        self.feedback_frames = {}
        self.learning_data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                                              'resources', 'learning_data')
        os.makedirs(self.learning_data_path, exist_ok=True)
        
        # Zone-aware behavior model data
        self.zone_behavior_data = {}
        self.zone_data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                                          'resources', 'zone_data')
        os.makedirs(self.zone_data_path, exist_ok=True)
        self._load_zone_configs()
        
        # Video tampering detection
        self.last_frame_hashes = {}
        self.frame_hash_history = {}
        
        # Load the model
        self.model = self._load_model()
        
        # Start background thread for model warmup
        threading.Thread(target=self._warm_up_model, daemon=True).start()
        
        logger.info("Violence detector initialized successfully with extended anomaly types")

    def _load_zone_configs(self):
        """Load zone-specific configurations"""
        try:
            config_path = os.path.join(self.zone_data_path, 'zone_configs.json')
            if os.path.exists(config_path):
                with open(config_path, 'r') as f:
                    self.zone_configs = json.load(f)
                logger.info(f"Loaded {len(self.zone_configs)} zone configurations")
            else:
                # Create default configs for common zones
                self.zone_configs = {
                    "entrance": {
                        "risk_level": "medium",
                        "allowed_behaviors": ["running"],
                        "threshold_adjust": -0.05
                    },
                    "parking": {
                        "risk_level": "low",
                        "allowed_behaviors": ["running"],
                        "threshold_adjust": -0.1
                    },
                    "lobby": {
                        "risk_level": "low",
                        "allowed_behaviors": ["running", "crowd_gathering"],
                        "threshold_adjust": -0.1
                    },
                    "restricted": {
                        "risk_level": "high",
                        "allowed_behaviors": [],
                        "threshold_adjust": 0.1
                    }
                }
                # Save default configs
                with open(config_path, 'w') as f:
                    json.dump(self.zone_configs, f, indent=4)
                logger.info("Created default zone configurations")
                
            # Load historical behavior data for zones
            for zone in self.zone_configs.keys():
                self._load_zone_behavior_data(zone)
                
        except Exception as e:
            logger.error(f"Error loading zone configurations: {e}")
            self.zone_configs = {}
            
    def _load_zone_behavior_data(self, zone):
        """Load historical behavior data for a specific zone"""
        try:
            data_path = os.path.join(self.zone_data_path, f"{zone}_behavior.pkl")
            if os.path.exists(data_path):
                with open(data_path, 'rb') as f:
                    self.zone_behavior_data[zone] = pickle.load(f)
                logger.info(f"Loaded behavior data for zone: {zone}")
            else:
                # Initialize with empty data
                self.zone_behavior_data[zone] = {
                    "historical_patterns": {},
                    "activity_heatmap": np.zeros((10, 10)),
                    "common_actions": {},
                    "unusual_events": [],
                    "last_updated": datetime.now().isoformat()
                }
                logger.info(f"Initialized new behavior data for zone: {zone}")
        except Exception as e:
            logger.error(f"Error loading behavior data for zone {zone}: {e}")
            self.zone_behavior_data[zone] = {
                "historical_patterns": {},
                "activity_heatmap": np.zeros((10, 10)),
                "common_actions": {},
                "unusual_events": [],
                "last_updated": datetime.now().isoformat()
            }

    def _warm_up_model(self):
        """Run inference on dummy data to warm up the model"""
        try:
            logger.info("Warming up model with dummy data...")
            dummy_frames = [np.zeros((224, 224, 3), dtype=np.float32) for _ in range(16)]
            batch = np.array(dummy_frames)
            batch = np.expand_dims(batch, axis=0)
            
            # Warm up MoviNet
            if isinstance(self.model, hub.KerasLayer) or hasattr(self.model, 'signatures'):
                if hasattr(self.model, 'signatures'):
                    infer = self.model.signatures['serving_default']
                    _ = infer(tf.constant(batch, dtype=tf.float32))
                else:
                    _ = self.model(batch)
            else:
                _ = self.model.predict(batch)
                
            logger.info("Model warmup completed successfully")
            
            # Initialize audio model
            try:
                logger.info("Loading YAMNet audio model...")
                self.audio_model = hub.load('https://tfhub.dev/google/yamnet/1')
                logger.info("YAMNet audio model loaded successfully")
            except Exception as ae:
                logger.error(f"Failed to load audio model: {ae}")
                
        except Exception as e:
            logger.error(f"Model warmup failed: {e}")

    def _init_audio_model(self):
        """Initialize the audio analysis model (YAMNet)"""
        try:
            logger.info("Loading YAMNet audio model...")
            self.audio_model = hub.load('https://tfhub.dev/google/yamnet/1')
            logger.info("Audio model loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load audio model: {e}")
            self.audio_model = None

    def _load_model(self):
        """Load the MoViNet model from TF Hub with error handling and CPU fallback"""
        try:
            # Suppress TensorFlow warnings about hardware instructions
            os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'
            
            # First try loading MoViNet A2
            try:
                logger.info("Loading MoViNet A2 model from TF Hub...")
                # Using MoViNet A2 from TF Hub
                hub_url = "https://tfhub.dev/tensorflow/movinet/a2/base/kinetics-600/classification/3"
                model = hub.load(hub_url)
                logger.info(f"Successfully loaded MoViNet model from {hub_url}")
                return model
            except Exception as e:
                logger.warning(f"Failed to load MoViNet model: {e}")
                logger.info("Falling back to alternative model...")
                
                # Try loading MoViNet A0 (smaller model) as first fallback
                try:
                    logger.info("Attempting to load MoViNet A0 (smaller model)...")
                    hub_url = "https://tfhub.dev/tensorflow/movinet/a0/base/kinetics-600/classification/3"
                    model = hub.load(hub_url)
                    logger.info(f"Successfully loaded MoViNet A0 model")
                    return model
                except Exception as e:
                    logger.warning(f"Failed to load MoViNet A0: {e}")
                    
                    # Try loading a locally saved model as second fallback
                    try:
                        model_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                                               'models', 'violence_model.h5')
                        
                        if os.path.exists(model_path):
                            logger.info(f"Loading local model from {model_path}")
                            model = tf.keras.models.load_model(model_path)
                            return model
                        else:
                            # Create a simplified model as final fallback
                            logger.warning("Local model not found, creating simplified model")
                            return self._create_fallback_model()
                    except Exception as inner_e:
                        logger.error(f"Failed to load fallback model: {inner_e}")
                        return self._create_fallback_model()
        except Exception as e:
            logger.error(f"Critical error in model loading: {e}")
            return self._create_fallback_model()

    def _create_fallback_model(self):
        """Create a simple CNN+LSTM model as fallback"""
        logger.info("Creating simplified CNN+LSTM model as fallback")
        
        # Create a simple CNN+LSTM model for video classification
        model = tf.keras.Sequential([
            tf.keras.layers.TimeDistributed(
                tf.keras.layers.Conv2D(16, (3, 3), activation='relu'),
                input_shape=(16, 224, 224, 3)
            ),
            tf.keras.layers.TimeDistributed(tf.keras.layers.MaxPooling2D((2, 2))),
            tf.keras.layers.TimeDistributed(tf.keras.layers.Conv2D(32, (3, 3), activation='relu')),
            tf.keras.layers.TimeDistributed(tf.keras.layers.MaxPooling2D((2, 2))),
            tf.keras.layers.TimeDistributed(tf.keras.layers.Conv2D(64, (3, 3), activation='relu')),
            tf.keras.layers.TimeDistributed(tf.keras.layers.MaxPooling2D((2, 2))),
            tf.keras.layers.TimeDistributed(tf.keras.layers.Flatten()),
            tf.keras.layers.LSTM(64, return_sequences=False),
            tf.keras.layers.Dense(32, activation='relu'),
            tf.keras.layers.Dense(len(self.anomaly_classes), activation='softmax')
        ])
        
        model.compile(
            optimizer='adam',
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        
        return model

    def preprocess_frame(self, frame):
        """Preprocess frame for MoviNet input"""
        try:
            # Handle None frames
            if frame is None:
                logger.warning("Frame is None in preprocess_frame")
                return np.zeros((224, 224, 3), dtype=np.float32)
            
            # Check and fix frame data type
            if frame.dtype != np.uint8:
                logger.warning(f"Converting frame from {frame.dtype} to uint8")
                # Convert float values to uint8 range
                if np.issubdtype(frame.dtype, np.floating):
                    frame = (frame * 255).astype(np.uint8)
                else:
                    frame = frame.astype(np.uint8)
            
            # Resize frame to 224x224 (MoviNet requirement)
            frame_resized = cv2.resize(frame, (224, 224))
            
            # Convert BGR to RGB (TensorFlow models expect RGB)
            if len(frame_resized.shape) == 3 and frame_resized.shape[2] == 3:
                try:
                    frame_rgb = cv2.cvtColor(frame_resized, cv2.COLOR_BGR2RGB)
                except Exception as e:
                    logger.error(f"Error in color conversion: {e}")
                    # If conversion fails, just use the resized frame as is
                    frame_rgb = frame_resized
            else:
                # If not a 3-channel color image, convert to 3-channel
                logger.warning(f"Unusual frame shape: {frame_resized.shape}, converting to 3-channel")
                if len(frame_resized.shape) == 2:  # Grayscale
                    frame_rgb = cv2.cvtColor(frame_resized, cv2.COLOR_GRAY2RGB)
                else:
                    # Just use as is but log the issue
                    frame_rgb = frame_resized
                    logger.warning(f"Unable to standardize frame with shape {frame_resized.shape}")
            
            # Normalize pixel values to [-1, 1] range for MoviNet
            frame_normalized = frame_rgb.astype(np.float32) / 127.5 - 1.0
            
            return frame_normalized
        except Exception as e:
            logger.error(f"Error preprocessing frame: {e}")
            # Return a black frame as fallback
            return np.zeros((224, 224, 3), dtype=np.float32)

    def get_bounding_box(self, frame):
        """Extract bounding box for regions of interest using motion detection"""
        try:
            # Ensure frame is in the right format (BGR uint8)
            if frame is None:
                logger.error("Frame is None in get_bounding_box")
                return [0, 0, 224, 224]  # Return default bounding box
            
            # Check if frame is float type and convert to uint8 if needed
            if frame.dtype != np.uint8:
                logger.warning(f"Converting frame from {frame.dtype} to uint8")
                # Convert float values to uint8 range
                if np.issubdtype(frame.dtype, np.floating):
                    frame = (frame * 255).astype(np.uint8)
                else:
                    frame = frame.astype(np.uint8)
            
            # Create a copy to avoid modifying the original
            frame_copy = frame.copy()
            
            # Convert to grayscale for motion detection
            try:
                # Make sure the frame is in BGR format before conversion
                if len(frame_copy.shape) == 3 and frame_copy.shape[2] == 3:
                    gray = cv2.cvtColor(frame_copy, cv2.COLOR_BGR2GRAY)
                else:
                    # If not a 3-channel image, use as is or convert to grayscale
                    if len(frame_copy.shape) == 2:
                        gray = frame_copy  # Already grayscale
                    else:
                        logger.warning(f"Unusual frame shape: {frame_copy.shape}, converting to grayscale")
                        gray = cv2.cvtColor(frame_copy, cv2.COLOR_RGB2GRAY)
                    
                gray = cv2.GaussianBlur(gray, (21, 21), 0)
                
                # Threshold to get binary image
                _, thresh = cv2.threshold(gray, 25, 255, cv2.THRESH_BINARY)
                
                # Find contours
                contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                
                if contours:
                    # Find the largest contour
                    largest_contour = max(contours, key=cv2.contourArea)
                    if cv2.contourArea(largest_contour) > 500:  # Minimum size threshold
                        x, y, w, h = cv2.boundingRect(largest_contour)
                        return [x, y, x+w, y+h]
                        
                # Return full frame dimensions if no significant contour found
                height, width = frame.shape[:2]
                return [0, 0, width, height]
            except Exception as cv_error:
                logger.error(f"OpenCV error in get_bounding_box: {cv_error}")
                # Get frame dimensions safely
                if len(frame.shape) >= 2:
                    height, width = frame.shape[:2]
                    return [0, 0, width, height]
                else:
                    return [0, 0, 224, 224]  # Default size
        except Exception as e:
            logger.error(f"Error getting bounding box: {e}")
            # Return full frame dimensions as fallback
            try:
                if frame is not None and len(frame.shape) >= 2:
                    height, width = frame.shape[:2]
                    return [0, 0, width, height]
            except:
                pass
            # Absolute fallback to standard size
            return [0, 0, 224, 224]

    def _detect_masked_faces(self, frame):
        """Detect masked or unrecognized faces in frame"""
        try:
            # Lazily initialize face detector if not already done
            if self.face_detector is None:
                # Load face detection model (haarcascade for simplicity)
                face_cascade_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
                                              'models', 'haarcascade_frontalface_default.xml')
                if os.path.exists(face_cascade_path):
                    self.face_detector = cv2.CascadeClassifier(face_cascade_path)
                else:
                    # Use OpenCV's built-in cascade file
                    self.face_detector = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
            
            # Convert to grayscale for face detection
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            
            # Detect faces
            faces = self.face_detector.detectMultiScale(gray, 1.1, 4)
            
            # If no faces detected, return false
            if len(faces) == 0:
                return False, 0.0
            
            # Simple masked face detection based on histogram analysis
            # For actual deployment, use a dedicated masked face detection model
            for (x, y, w, h) in faces:
                face_roi = frame[y:y+h, x:x+w]
                
                # Skip very small faces
                if w < 30 or h < 30:
                    continue
                
                # Convert to HSV color space
                hsv_face = cv2.cvtColor(face_roi, cv2.COLOR_BGR2HSV)
                
                # Create mask for skin tone range (simplified)
                lower_skin = np.array([0, 20, 70], dtype=np.uint8)
                upper_skin = np.array([20, 255, 255], dtype=np.uint8)
                mask = cv2.inRange(hsv_face, lower_skin, upper_skin)
                
                # Calculate percentage of skin pixels
                skin_percent = np.sum(mask > 0) / (w * h)
                
                # Low skin percentage might indicate masked face
                if skin_percent < 0.25:  # Threshold for masked face detection
                    return True, 0.7 + (0.3 * (1 - skin_percent))  # Higher confidence for less skin
            
            return False, 0.0
        except Exception as e:
            logger.error(f"Error in masked face detection: {e}")
            return False, 0.0

    def _detect_crowd_gathering(self, frame):
        """Detect crowd gathering in frame"""
        try:
            # Convert to grayscale
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            
            # Use HOG descriptor for person detection
            if self.crowd_detector is None:
                self.crowd_detector = cv2.HOGDescriptor()
                self.crowd_detector.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
            
            # Detect people
            people, _ = self.crowd_detector.detectMultiScale(gray, winStride=(8, 8), padding=(32, 32), scale=1.05)
            
            # Count number of people
            person_count = len(people)
            
            # More than 5 people might indicate a crowd
            if person_count > 5:
                # Confidence based on number of people
                confidence = min(0.5 + (person_count - 5) * 0.05, 0.95)
                return True, confidence, person_count
            
            return False, 0.0, person_count
        except Exception as e:
            logger.error(f"Error in crowd detection: {e}")
            return False, 0.0, 0

    def _detect_running_or_falling(self, frame_buffer):
        """Detect running or falling based on optical flow"""
        if len(frame_buffer) < 5:  # Need at least 5 frames
            return False, "none", 0.0
        
        try:
            # Take every other frame to increase temporal difference
            prev_frame = frame_buffer[-5]
            curr_frame = frame_buffer[-1]
            
            # Convert to grayscale
            prev_gray = cv2.cvtColor(prev_frame, cv2.COLOR_BGR2GRAY)
            curr_gray = cv2.cvtColor(curr_frame, cv2.COLOR_BGR2GRAY)
            
            # Calculate optical flow using Farneback method
            flow = cv2.calcOpticalFlowFarneback(prev_gray, curr_gray, None, 0.5, 3, 15, 3, 5, 1.2, 0)
            
            # Calculate magnitude and angle of optical flow
            mag, ang = cv2.cartToPolar(flow[..., 0], flow[..., 1])
            
            # Calculate average and max magnitude of motion
            avg_mag = np.mean(mag)
            max_mag = np.max(mag)
            
            # Rapid horizontal motion often indicates running
            horizontal_flow = np.abs(flow[..., 0])
            avg_horizontal = np.mean(horizontal_flow)
            
            # Rapid vertical motion might indicate falling
            vertical_flow = np.abs(flow[..., 1])
            avg_vertical = np.mean(vertical_flow)
            
            # Determine if running or falling
            if avg_horizontal > 5.0 and avg_horizontal > avg_vertical * 1.5:
                return True, "running", min(0.5 + avg_horizontal * 0.05, 0.95)
            elif avg_vertical > 7.0 and avg_vertical > avg_horizontal * 1.2:
                return True, "falling", min(0.5 + avg_vertical * 0.05, 0.95)
            elif avg_mag > 6.0:  # General rapid motion
                return True, "running" if avg_horizontal > avg_vertical else "falling", min(0.5 + avg_mag * 0.03, 0.9)
            
            return False, "none", 0.0
        except Exception as e:
            logger.error(f"Error in running/falling detection: {e}")
            return False, "none", 0.0

    def _detect_loitering(self, camera_id):
        """Detect if the same person has been in frame for too long"""
        if camera_id not in self.camera_frame_buffers:
            return False, 0.0
        
        try:
            # Check if the frame buffer exists and has enough frames
            frame_buffer = self.camera_frame_buffers[camera_id]
            if len(frame_buffer) < 16:
                return False, 0.0
            
            # In a real implementation, this would use person tracking and time measurement
            # For this example, we'll use a simple approximation:
            # - Compare first and last frame in buffer
            # - If they're similar but have small movements, that may indicate loitering
            
            first_frame = frame_buffer[0]
            last_frame = frame_buffer[-1]
            
            # Convert to grayscale
            first_gray = cv2.cvtColor(first_frame, cv2.COLOR_BGR2GRAY)
            last_gray = cv2.cvtColor(last_frame, cv2.COLOR_BGR2GRAY)
            
            # Calculate structural similarity index
            score = cv2.matchTemplate(first_gray, last_gray, cv2.TM_CCOEFF_NORMED)[0][0]
            
            # High similarity with some movement might indicate loitering
            if score > 0.7 and score < 0.95:
                confidence = (score - 0.7) / 0.25 * 0.8  # Scale to 0-0.8 range
                return True, confidence
            
            return False, 0.0
        except Exception as e:
            logger.error(f"Error in loitering detection: {e}")
            return False, 0.0

    def analyze_audio(self, audio_data, sample_rate=16000):
        """Analyze audio data for anomalous sounds (gunshots, screams, breaking glass, etc.)"""
        if self.audio_model is None:
            logger.warning("Audio model not available for detection")
            return False, 0.0, "unknown"
            
        try:
            # Process audio with YAMNet
            scores, embeddings, spectrogram = self.audio_model(audio_data)
            scores_np = scores.numpy()
            
            # Define classes of interest for security
            violence_related_classes = ["Screaming", "Gunshot, gunfire", "Explosion", "Breaking", "Glass", "Shatter"]
            emergency_classes = ["Siren", "Emergency vehicle", "Police car (siren)", "Fire engine, fire truck (siren)"]
            distress_classes = ["Crying, sobbing", "Whimper", "Yell"]
            
            # Map class indices to names (approximation - should match YAMNet's actual classes)
            class_names = [
                "Screaming", "Gunshot, gunfire", "Explosion", "Breaking", "Glass", "Shatter",
                "Siren", "Emergency vehicle", "Police car (siren)", "Fire engine, fire truck (siren)",
                "Crying, sobbing", "Whimper", "Yell", "Speech", "Music", "Vehicle", "Crowd", "Animal",
                "Water", "Wind", "Silence"
            ]
            
            # Get top predictions
            top_indices = scores_np.mean(axis=0).argsort()[-5:][::-1]
            
            is_anomaly = False
            confidence = 0.0
            sound_type = "unknown"
            
            logger.debug("Audio analysis top predictions:")
            for i, idx in enumerate(top_indices):
                class_name = class_names[idx] if idx < len(class_names) else f"Class {idx}"
                score = scores_np.mean(axis=0)[idx]
                logger.debug(f"  {i+1}. {class_name}: {score:.4f}")
                
                # Check if this is a violence-related sound
                if class_name in violence_related_classes and score > 0.3:
                    is_anomaly = True
                    confidence = score
                    sound_type = "violence_audio"
                    break
                    
                # Check if this is an emergency sound
                elif class_name in emergency_classes and score > 0.3:
                    is_anomaly = True
                    confidence = score
                    sound_type = "emergency_audio"
                    break
                    
                # Check if this is a distress sound
                elif class_name in distress_classes and score > 0.3:
                    is_anomaly = True
                    confidence = score
                    sound_type = "distress_audio"
                    break
            
            return is_anomaly, confidence, sound_type
            
        except Exception as e:
            logger.error(f"Error analyzing audio: {e}")
            return False, 0.0, "error"
    
    def smart_frame_sampling(self, frame):
        """Determine if a frame should be processed based on content"""
        # Convert to grayscale for simpler processing
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        
        # Calculate average pixel value as a simple activity metric
        avg_value = np.mean(gray)
        
        # Check if this is a low-light frame
        is_low_light = avg_value < 50
        
        # Enhance low-light frames
        if is_low_light:
            # Apply gamma correction to enhance visibility
            gamma = 1.5
            frame = np.power(frame/255.0, 1.0/gamma) * 255.0
            frame = frame.astype(np.uint8)
        
        # Calculate frame difference for motion detection
        has_motion = False
        
        if len(self.frame_buffer) > 0:
            prev_frame = cv2.cvtColor(self.frame_buffer[-1], cv2.COLOR_BGR2GRAY)
            frame_diff = cv2.absdiff(gray, prev_frame)
            motion_score = np.mean(frame_diff)
            has_motion = motion_score > 10  # Threshold for motion
        
        # Return original or enhanced frame and whether to process it
        return frame, (has_motion or len(self.frame_buffer) < 5)
    
    def detect_tampering(self, frame, camera_id):
        """Detect video tampering like looping or freezing"""
        # Calculate perceptual hash (simplified approach since imagehash might not be available)
        small_frame = cv2.resize(frame, (32, 32))
        gray = cv2.cvtColor(small_frame, cv2.COLOR_BGR2GRAY)
        # Create a simple hash using the first 8x8 block of the image
        sample = gray[:8, :8].flatten()
        frame_hash = ''.join(['1' if p > np.mean(sample) else '0' for p in sample])
        
        # Initialize history for this camera if needed
        if camera_id not in self.frame_hash_history:
            self.frame_hash_history[camera_id] = deque(maxlen=100)
            self.last_frame_hashes[camera_id] = None
        
        # Check for repeated frames (potential loop)
        is_tampering = False
        tampering_type = "none"
        confidence = 0.0
        
        if self.last_frame_hashes.get(camera_id) == frame_hash:
            # Possible frozen frame
            consecutive_same = sum(1 for h in self.frame_hash_history[camera_id] if h == frame_hash)
            if consecutive_same > 10:  # More than 10 identical frames
                is_tampering = True
                tampering_type = "frozen_video"
                confidence = min(consecutive_same / 20.0, 0.95)  # Max confidence of 95%
        else:
            # Check for looping patterns
            hashes = list(self.frame_hash_history[camera_id])
            if len(hashes) >= 30:  # Need enough history
                # Check for repeating pattern
                for pattern_len in range(5, 15):  # Check patterns of length 5-15
                    if len(hashes) < pattern_len * 2:
                        continue
                    
                    recent = hashes[-pattern_len:]
                    earlier = hashes[-(pattern_len*2):-pattern_len]
                    
                    if recent == earlier:  # Exact match indicates loop
                        is_tampering = True
                        tampering_type = "looped_video"
                        confidence = 0.8
                        break
        
        # Update history
        self.frame_hash_history[camera_id].append(frame_hash)
        self.last_frame_hashes[camera_id] = frame_hash
        
        return is_tampering, tampering_type, confidence
    
    def update_zone_behavior(self, zone, action_type, confidence, timestamp=None):
        """Update zone-specific behavior model with new observations"""
        if zone not in self.zone_behavior_data:
            self._load_zone_behavior_data(zone)
            
        if timestamp is None:
            timestamp = datetime.now()
            
        # Get hour of day for temporal context
        hour = timestamp.hour
        
        # Update historical patterns
        hour_key = f"{hour:02d}"
        if hour_key not in self.zone_behavior_data[zone]["historical_patterns"]:
            self.zone_behavior_data[zone]["historical_patterns"][hour_key] = {}
            
        if action_type not in self.zone_behavior_data[zone]["historical_patterns"][hour_key]:
            self.zone_behavior_data[zone]["historical_patterns"][hour_key][action_type] = {
                "count": 0,
                "avg_confidence": 0.0
            }
            
        # Update statistics
        current = self.zone_behavior_data[zone]["historical_patterns"][hour_key][action_type]
        current["count"] += 1
        current["avg_confidence"] = ((current["avg_confidence"] * (current["count"] - 1)) + confidence) / current["count"]
        
        # Update common actions
        if action_type not in self.zone_behavior_data[zone]["common_actions"]:
            self.zone_behavior_data[zone]["common_actions"][action_type] = 0
        self.zone_behavior_data[zone]["common_actions"][action_type] += 1
        
        # Update last_updated
        self.zone_behavior_data[zone]["last_updated"] = timestamp.isoformat()
        
        # Save data periodically (every 10 updates)
        if sum(self.zone_behavior_data[zone]["common_actions"].values()) % 10 == 0:
            self._save_zone_behavior_data(zone)
    
    def _save_zone_behavior_data(self, zone):
        """Save zone behavior data to disk"""
        try:
            data_path = os.path.join(self.zone_data_path, f"{zone}_behavior.pkl")
            with open(data_path, 'wb') as f:
                pickle.dump(self.zone_behavior_data[zone], f)
            logger.debug(f"Saved behavior data for zone: {zone}")
        except Exception as e:
            logger.error(f"Error saving behavior data for zone {zone}: {e}")
    
    def is_anomaly_for_zone(self, zone, action_type, confidence, timestamp=None):
        """Check if an action is anomalous for a specific zone based on learned patterns"""
        if zone not in self.zone_behavior_data:
            return True, 0.7  # If no data, treat as anomalous
            
        if timestamp is None:
            timestamp = datetime.now()
            
        # Get hour of day
        hour = timestamp.hour
        hour_key = f"{hour:02d}"
        
        # First, check zone configuration for explicitly allowed behaviors
        if zone in self.zone_configs and "allowed_behaviors" in self.zone_configs[zone]:
            if action_type in self.zone_configs[zone]["allowed_behaviors"]:
                return False, 0.1
        
        # Next, check historical patterns
        if (hour_key in self.zone_behavior_data[zone]["historical_patterns"] and 
            action_type in self.zone_behavior_data[zone]["historical_patterns"][hour_key]):
            
            # Check frequency
            action_data = self.zone_behavior_data[zone]["historical_patterns"][hour_key][action_type]
            
            # If this happens regularly in this zone at this hour, it's less anomalous
            if action_data["count"] > 10:  # Seen this many times before
                return False, 0.3
                
        # Finally, check common actions
        common_actions = self.zone_behavior_data[zone]["common_actions"]
        total_actions = sum(common_actions.values())
        
        if total_actions > 0 and action_type in common_actions:
            frequency = common_actions[action_type] / total_actions
            
            # If this action is common (>5% of all actions), it's less likely to be anomalous
            if frequency > 0.05:
                return False, 0.4
        
        # If we reach here, it's likely anomalous for this zone
        return True, 0.8
    
    def save_feedback(self, camera_id, frames, prediction, actual_label, confidence):
        """Save frames and feedback for learning"""
        try:
            import datetime
            timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            
            # Create directory structure
            sample_dir = os.path.join(self.learning_data_path, actual_label, timestamp)
            os.makedirs(sample_dir, exist_ok=True)
            
            # Save frames
            for i, frame in enumerate(frames[:16]):  # Save up to 16 frames
                frame_path = os.path.join(sample_dir, f"frame_{i:02d}.jpg")
                cv2.imwrite(frame_path, frame)
            
            # Save metadata
            metadata = {
                "camera_id": camera_id,
                "prediction": prediction,
                "actual_label": actual_label,
                "confidence": confidence,
                "timestamp": timestamp
            }
            
            with open(os.path.join(sample_dir, "metadata.json"), 'w') as f:
                json.dump(metadata, f, indent=4)
                
            logger.info(f"Saved feedback data for camera {camera_id}, prediction: {prediction}, actual: {actual_label}")
            
            # Store in memory for potential immediate learning
            key = f"{camera_id}_{timestamp}"
            self.feedback_frames[key] = {
                "frames": frames[:16],
                "prediction": prediction,
                "actual_label": actual_label,
                "confidence": confidence
            }
            
            # Clean up old feedback data
            if len(self.feedback_frames) > 100:
                oldest_key = list(self.feedback_frames.keys())[0]
                del self.feedback_frames[oldest_key]
                
            return True
        except Exception as e:
            logger.error(f"Error saving feedback: {e}")
            return False

    def get_zone_specific_threshold(self, zone, camera_id, timestamp=None):
        """Get adjusted threshold based on zone, time, and camera history"""
        base_threshold = self.threshold
        
        if timestamp is None:
            import datetime
            timestamp = datetime.datetime.now()
            
        # 1. Zone-based adjustment
        zone_adjust = 0
        if zone in self.zone_configs:
            zone_adjust = self.zone_configs[zone].get("threshold_adjust", 0)
        
        # 2. Time-based adjustment
        time_adjust = 0
        hour = timestamp.hour
        for context, data in self.time_contexts.items():
            if data['start'] <= hour < data['end'] or (data['start'] > data['end'] and (hour >= data['start'] or hour < data['end'])):
                time_adjust = data.get("threshold_adjust", 0)
                break
        
        # 3. Historical false-positive adjustment
        fp_adjust = 0
        # TODO: Implement historical false-positive tracking
        
        # Calculate final threshold
        adjusted_threshold = base_threshold + zone_adjust + time_adjust + fp_adjust
        
        # Clamp to reasonable range
        return max(0.3, min(adjusted_threshold, 0.9))
    
    def process_frame_batch(self, frames, camera_id="default", zone=None, audio_data=None):
        """Process a batch of frames with optional audio data and zone context"""
        try:
            # First, determine if each frame contains significant motion/content using smart sampling
            processed_frames = []
            for frame in frames:
                enhanced_frame, should_process = self.smart_frame_sampling(frame)
                if should_process:
                    processed_frames.append(enhanced_frame)
            
            # If not enough frames to process, add the last frames we've seen
            if len(processed_frames) < 8:
                logger.debug(f"Not enough active frames ({len(processed_frames)}), supplementing with previous frames")
                if camera_id in self.camera_frame_buffers and len(self.camera_frame_buffers[camera_id]) > 0:
                    # Add frames from buffer to reach at least 8
                    needed = 8 - len(processed_frames)
                    processed_frames = list(self.camera_frame_buffers[camera_id])[-needed:] + processed_frames
            
            # Initialize camera buffer if needed
            if camera_id not in self.camera_frame_buffers:
                self.camera_frame_buffers[camera_id] = deque(maxlen=32)
                self.camera_confidence_history[camera_id] = deque(maxlen=10)
            
            # Add current frames to buffer
            for frame in processed_frames:
                self.camera_frame_buffers[camera_id].append(frame)
            
            # Check video tampering
            tampering, tampering_type, tampering_confidence = self.detect_tampering(frames[-1], camera_id)
            if tampering and tampering_confidence > 0.7:
                logger.warning(f"Potential video tampering detected on camera {camera_id}: {tampering_type} ({tampering_confidence:.2f})")
                # Return tampering as anomaly
                return True, tampering_confidence, tampering_type, None, "high", "security_breach"
                
            # Make sure we have enough frames
            if len(self.camera_frame_buffers[camera_id]) < 16:
                logger.debug(f"Not enough frames in buffer for camera {camera_id} yet, skipping detection")
                return False, 0.0, "not_enough_frames", None, "low", "normal"
            
            # Get latest 16 frames
            frame_sequence = list(self.camera_frame_buffers[camera_id])[-16:]
            
            # Process frames with MoviNet
            frame_sequence = [self.preprocess_frame(frame) for frame in frame_sequence]
            
            # Convert to tensor
            batch = np.array(frame_sequence)
            batch = np.expand_dims(batch, axis=0)
            
            # Process with model
            if hasattr(self.model, 'signatures'):
                # TF SavedModel
                infer = self.model.signatures['serving_default']
                output = infer(tf.constant(batch, dtype=tf.float32))
                predictions = next(iter(output.values())).numpy()[0]
            elif isinstance(self.model, hub.KerasLayer):
                # TF Hub model
                predictions = self.model(batch).numpy()[0]
            else:
                # Regular TF model
                predictions = self.model.predict(batch)[0]
            
            # Process audio if provided
            audio_anomaly = False
            audio_confidence = 0.0
            audio_type = "none"
            
            if audio_data is not None and self.audio_model is not None:
                try:
                    audio_anomaly, audio_confidence, audio_type = self.analyze_audio(audio_data)
                except Exception as e:
                    logger.error(f"Error analyzing audio: {e}")
            
            # Get top action prediction
            top_action_idx = np.argmax(predictions)
            top_action_confidence = predictions[top_action_idx]
            
            # Get action type
            if top_action_idx < len(self.index_to_class):
                action_type = self.index_to_class[top_action_idx]
            else:
                action_type = "unknown"
            
            # Combine video and audio results
            combined_confidence = top_action_confidence
            combined_type = action_type
            
            if audio_anomaly and audio_confidence > top_action_confidence:
                # If audio detection is stronger, use it
                combined_confidence = audio_confidence
                combined_type = audio_type
            elif audio_anomaly and audio_confidence > 0.6 and top_action_confidence > 0.4:
                # If both audio and video detect issues, boost confidence
                combined_confidence = (audio_confidence + top_action_confidence) / 2 + 0.1
                combined_confidence = min(combined_confidence, 0.95)  # Cap at 0.95
            
            # Apply zone-specific thresholds
            threshold_to_use = self.threshold
            if zone is not None:
                threshold_to_use = self.get_zone_specific_threshold(zone, camera_id)
                
                # Check if this action is anomalous for this zone
                is_zone_anomaly, zone_confidence = self.is_anomaly_for_zone(zone, combined_type, combined_confidence)
                
                if not is_zone_anomaly and combined_type in ["running", "crowd_gathering"]:
                    # Reduce confidence for behaviors that are normal in this zone
                    combined_confidence *= 0.5
                
                # Update zone behavior model
                self.update_zone_behavior(zone, combined_type, combined_confidence)
            
            # Get bounding box for people/objects involved
            bounding_box = self.get_bounding_box(frame_sequence[-1])
            
            # Get severity level
            severity = self.severity_mapping.get(combined_type, "medium")
            
            # Get event type
            event_type = self.event_type_mapping.get(combined_type, "unusual_behavior")
            
            # Add to confidence history for temporal smoothing
            self.camera_confidence_history[camera_id].append(combined_confidence)
            
            # Apply temporal smoothing
            if len(self.camera_confidence_history[camera_id]) > 3:
                smoothed_confidence = sum(self.camera_confidence_history[camera_id]) / len(self.camera_confidence_history[camera_id])
            else:
                smoothed_confidence = combined_confidence
            
            # Final anomaly decision
            is_anomaly = smoothed_confidence > threshold_to_use
            
            return is_anomaly, smoothed_confidence, combined_type, bounding_box, severity, event_type
            
        except Exception as e:
            logger.error(f"Error in process_frame_batch: {e}")
            return False, 0.0, "error", None, "low", "normal"

    def detect_violence(self, frame, camera_id="default", zone=None, audio_data=None):
        """Legacy method for single frame detection, now with zone context support"""
        try:
            # Initialize camera buffer if needed
            if camera_id not in self.camera_frame_buffers:
                self.camera_frame_buffers[camera_id] = deque(maxlen=32)
            
            # Add current frame to buffer
            self.camera_frame_buffers[camera_id].append(frame)
            
            # If we have enough frames, process as a batch
            if len(self.camera_frame_buffers[camera_id]) >= 16:
                # Get the latest frames
                frame_sequence = list(self.camera_frame_buffers[camera_id])[-16:]
                
                # Process the batch with zone context
                is_anomaly, confidence, anomaly_type, bounding_box, severity, event_type = self.process_frame_batch(
                    frame_sequence, camera_id, zone, audio_data)
                
                return is_anomaly, confidence, anomaly_type, bounding_box, severity
            else:
                # Not enough frames yet
                return False, 0.0, "insufficient_frames", None, "low"
                
        except Exception as e:
            logger.error(f"Error in detect_violence: {e}")
            return False, 0.0, "error", None, "low"

    def clear_camera_buffer(self, camera_id):
        """Clear the frame buffer for a specific camera"""
        if camera_id in self.camera_frame_buffers:
            self.camera_frame_buffers[camera_id].clear()
            logger.debug(f"Cleared buffer for camera {camera_id}")

    def get_supported_anomaly_types(self):
        """Return list of supported anomaly types"""
        return list(self.anomaly_classes.keys())

    def set_threshold(self, threshold):
        """Set the confidence threshold"""
        self.threshold = float(threshold)
        logger.info(f"Updated threshold to {self.threshold}")
        return self.threshold

    def add_feedback(self, camera_id, frames, predicted_label, actual_label, confidence):
        """Process user feedback for continuous learning"""
        # Save frames and metadata for future training
        return self.save_feedback(camera_id, frames, predicted_label, actual_label, confidence)
        
    def get_zone_configs(self):
        """Get all zone configurations"""
        return self.zone_configs
        
    def update_zone_config(self, zone, config_data):
        """Update configuration for a specific zone"""
        try:
            if zone not in self.zone_configs:
                self.zone_configs[zone] = {}
                
            # Update config with provided values
            for key, value in config_data.items():
                self.zone_configs[zone][key] = value
                
            # Save updated configurations
            config_path = os.path.join(self.zone_data_path, 'zone_configs.json')
            with open(config_path, 'w') as f:
                json.dump(self.zone_configs, f, indent=4)
                
            logger.info(f"Updated configuration for zone: {zone}")
            return True
        except Exception as e:
            logger.error(f"Error updating zone configuration: {e}")
            return False
