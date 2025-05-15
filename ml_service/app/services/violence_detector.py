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
        
        # Load the model
        self.model = self._load_model()
        
        # Start background thread for model warmup
        threading.Thread(target=self._warm_up_model, daemon=True).start()
        
        logger.info("Violence detector initialized successfully with extended anomaly types")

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
        except Exception as e:
            logger.error(f"Model warmup failed: {e}")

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
            # Resize frame to 224x224 (MoviNet requirement)
            frame = cv2.resize(frame, (224, 224))
            
            # Convert BGR to RGB (TensorFlow models expect RGB)
            frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            
            # Normalize pixel values to [-1, 1] range for MoviNet
            frame = frame / 127.5 - 1.0
            
            return frame
        except Exception as e:
            logger.error(f"Error preprocessing frame: {e}")
            # Return a black frame as fallback
            return np.zeros((224, 224, 3))

    def get_bounding_box(self, frame):
        """Extract bounding box for regions of interest using motion detection"""
        try:
            # Convert to grayscale for motion detection
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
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
        except Exception as e:
            logger.error(f"Error getting bounding box: {e}")
            # Return full frame dimensions as fallback
            height, width = frame.shape[:2]
            return [0, 0, width, height]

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

    def process_frame_batch(self, frames, camera_id="default"):
        """Process a batch of 16 frames with improved temporal context"""
        try:
            # Preprocess each frame in the batch
            processed_frames = [self.preprocess_frame(frame) for frame in frames]
            
            # Convert to numpy array with shape [1, 16, 224, 224, 3]
            batch = np.array(processed_frames)
            batch = np.expand_dims(batch, axis=0)  # Add batch dimension
            
            # Get predictions using MoviNet
            try:
                # Check if using MoViNet from TF Hub
                if isinstance(self.model, hub.KerasLayer) or hasattr(self.model, 'signatures'):
                    # MoViNet inference
                    if hasattr(self.model, 'signatures'):
                        infer = self.model.signatures['serving_default']
                        outputs = infer(tf.constant(batch, dtype=tf.float32))
                        # Extract relevant outputs based on the model's signature
                        logits = outputs['output_0']
                        probabilities = tf.nn.softmax(logits).numpy()[0]
                    else:
                        # Using Keras layer
                        probabilities = self.model(batch).numpy()[0]
                else:
                    # Regular Keras model
                    probabilities = self.model.predict(batch)[0]
                
                # Find the top 3 predictions for more flexible detection
                top_indices = np.argsort(probabilities)[-3:][::-1]
                top_probs = probabilities[top_indices]
                
                # Improved logic for anomaly detection
                # Get the highest probability anomaly class
                max_prob_class_idx = top_indices[0]
                max_prob = top_probs[0]
                
                # Initialize camera-specific confidence history if not exists
                if camera_id not in self.camera_confidence_history:
                    self.camera_confidence_history[camera_id] = deque(maxlen=5)  # Keep track of last 5 predictions
                
                # Add current prediction to history
                self.camera_confidence_history[camera_id].append((max_prob_class_idx, max_prob))
                
                # Run specialized detectors
                last_frame = frames[-1]  # Use the most recent frame for specialized detection
                
                # Check for masked faces
                has_masked_face, masked_face_conf = self._detect_masked_faces(last_frame)
                
                # Check for crowd gathering
                has_crowd, crowd_conf, person_count = self._detect_crowd_gathering(last_frame)
                
                # Check for running or falling using optical flow
                has_motion, motion_type, motion_conf = self._detect_running_or_falling(frames)
                
                # Check for loitering
                has_loitering, loitering_conf = self._detect_loitering(camera_id)
                
                # Determine the final anomaly type and confidence based on all detectors
                if has_masked_face and masked_face_conf > max_prob:
                    anomaly_type = 'masked_face'
                    confidence = masked_face_conf
                elif has_crowd and crowd_conf > max_prob:
                    anomaly_type = 'crowd_gathering'
                    confidence = crowd_conf
                elif has_motion and motion_conf > max_prob:
                    anomaly_type = motion_type  # 'running' or 'falling'
                    confidence = motion_conf
                elif has_loitering and loitering_conf > max_prob:
                    anomaly_type = 'loitering'
                    confidence = loitering_conf
                else:
                    # Use the model's primary prediction
                    anomaly_type = self.index_to_class.get(max_prob_class_idx, 'violence')
                    confidence = max_prob
                
                # Apply temporal smoothing using the confidence history
                if len(self.camera_confidence_history[camera_id]) >= 3:
                    # Calculate weighted average of the last 3 confidence scores (more weight to recent)
                    recent_scores = list(self.camera_confidence_history[camera_id])[-3:]
                    weighted_conf = (recent_scores[0][1] * 0.2 + 
                                   recent_scores[1][1] * 0.3 + 
                                   recent_scores[2][1] * 0.5)
                    
                    # Use the smoothed confidence
                    confidence = 0.7 * confidence + 0.3 * weighted_conf
                
                # Get the corresponding event type and severity
                event_type = self.event_type_mapping.get(anomaly_type, 'violence')
                severity_level = self.severity_mapping.get(anomaly_type, 'medium')
                
                # Return the final result with enhanced metadata
                return {
                    'is_anomaly': confidence > self.threshold,
                    'type': anomaly_type,
                    'event_type': event_type,
                    'confidence': float(confidence),
                    'severity_level': severity_level,
                    'bounding_box': self.get_bounding_box(frames[-1]),
                    'metadata': {
                        'person_count': person_count if has_crowd else None,
                        'has_masked_face': has_masked_face,
                        'has_motion': has_motion,
                        'motion_type': motion_type if has_motion else None,
                        'has_loitering': has_loitering
                    }
                }
            except Exception as e:
                logger.error(f"Error during model inference: {e}")
                return {
                    'is_anomaly': False,
                    'type': 'unknown',
                    'confidence': 0.0,
                    'severity_level': 'low',
                    'bounding_box': [0, 0, 224, 224]
                }
        except Exception as e:
            logger.error(f"Error processing frame batch: {e}")
            return {
                'is_anomaly': False,
                'type': 'error',
                'confidence': 0.0,
                'severity_level': 'low',
                'bounding_box': [0, 0, 224, 224]
            }

    def detect_violence(self, frame, camera_id="default"):
        """Detect violence or anomalies in a single frame and manage buffer"""
        try:
            # Initialize camera buffer if it doesn't exist
            if camera_id not in self.camera_frame_buffers:
                self.camera_frame_buffers[camera_id] = deque(maxlen=16)
            
            # Convert the base64 string to image if needed
            if isinstance(frame, str) and frame.startswith('data:image'):
                # Extract the base64 content
                frame = frame.split(',')[1]
                import base64
                img_data = base64.b64decode(frame)
                
                # Convert to numpy array
                frame = cv2.imdecode(np.frombuffer(img_data, np.uint8), cv2.IMREAD_COLOR)
            
            # Add frame to camera-specific buffer
            self.camera_frame_buffers[camera_id].append(frame)
            
            # If we have enough frames, process the batch
            if len(self.camera_frame_buffers[camera_id]) == 16:
                result = self.process_frame_batch(list(self.camera_frame_buffers[camera_id]), camera_id)
                
                # Keep 8 frames for overlapping detection (50% overlap)
                # This creates a sliding window effect
                for _ in range(8):
                    if self.camera_frame_buffers[camera_id]:
                        self.camera_frame_buffers[camera_id].popleft()
                
                return result
            else:
                # Not enough frames yet
                return {
                    'is_anomaly': False,
                    'type': 'insufficient_frames',
                    'confidence': 0.0,
                    'severity_level': 'low',
                    'bounding_box': [0, 0, frame.shape[1], frame.shape[0]]
                }
        except Exception as e:
            logger.error(f"Error in detect_violence: {e}")
            return {
                'is_anomaly': False,
                'type': 'error',
                'confidence': 0.0,
                'severity_level': 'low',
                'bounding_box': [0, 0, 640, 480]  # Default size
            }
    
    def clear_camera_buffer(self, camera_id):
        """Clear the frame buffer for a specific camera"""
        if camera_id in self.camera_frame_buffers:
            self.camera_frame_buffers[camera_id].clear()
        if camera_id in self.camera_confidence_history:
            self.camera_confidence_history[camera_id].clear()
    
    def get_supported_anomaly_types(self):
        """Return the list of supported anomaly types"""
        return list(self.anomaly_classes.keys())
    
    def set_threshold(self, threshold):
        """Set the confidence threshold for anomaly detection"""
        self.threshold = max(0.0, min(1.0, threshold))
        return self.threshold
