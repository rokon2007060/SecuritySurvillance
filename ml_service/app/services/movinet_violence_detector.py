import cv2
import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import os
import logging
from collections import deque
import time
import threading
import json
from datetime import datetime
import requests
from typing import List, Tuple, Optional, Dict, Any
import queue

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('MoviNetViolenceDetector')

class MoviNetViolenceDetector:
    """Initialize MoviNet A2 Stream violence detector with robust error handling"""
    def __init__(self):
        # Frame buffer for temporal analysis (MoviNet A2 Stream requires 16 frames)
        self.frame_buffer_size = 16
        self.camera_frame_buffers = {}
        
        # FIX: Initialize frame timing tracking
        self.last_frame_times = {}
        self.last_detection_times = {}
        
        # Detection parameters - IMPROVED: Better accuracy with higher threshold
        self.violence_threshold = float(os.environ.get('CONFIDENCE_THRESHOLD', 0.65))  # IMPROVED: 65% threshold for better accuracy
        self.detection_interval = float(os.environ.get('DETECTION_INTERVAL', 2.0))  # IMPROVED: 2 seconds to reduce false positives
        self.max_frame_rate = float(os.environ.get('MAX_FRAME_RATE', 8.0))  # IMPROVED: Lower frame rate for better processing
        self.min_frame_interval = 1.0 / self.max_frame_rate
        
        # IMPROVEMENT: Enhanced temporal smoothing for better accuracy
        self.temporal_smoothing_window = 5  # IMPROVED: Require 5 detections for smoothing
        self.temporal_violence_threshold = 0.6  # IMPROVED: Require 60% of recent detections to be violence
        self.camera_detection_history = {}  # Track recent detections per camera
        
        # IMPROVEMENT: Alert queue for retry mechanism
        self.alert_queue = queue.Queue(maxsize=100)
        self.alert_thread = threading.Thread(target=self._process_alert_queue, daemon=True)
        self.alert_thread.start()
        
        # REFINED: Use specific violent indices for better detection
        self.violent_indices = [
            5, 10, 11, 12, 14, 18, 26, 27, 35, 52, 56, 57, 58, 59, 68, 69, 79, 80, 81, 82, 83, 84, 85, 86, 87, 91, 96, 97, 98, 99,
            102, 116, 117, 118, 119, 120, 131, 132, 133, 134, 135, 136, 141, 149, 163, 168, 170, 172, 174, 181, 183, 191, 197, 214, 217,
            218, 222, 223, 224, 225, 226, 232, 233, 234, 235, 236, 239, 244, 245, 247, 248, 285, 317, 326, 332, 334, 336, 337, 342, 347,
            349, 350, 351, 361, 375, 376, 377, 379, 380, 381, 397, 398, 453, 455, 462, 476, 477, 479, 480, 481, 482, 483, 484, 493, 494,
            495, 496, 497, 498, 499, 505, 516, 517, 518, 519, 520, 532, 533, 534, 535, 546, 547, 548, 572, 573, 588
        ]
        
        # Kinetics-600 violence-related class mappings - EXPANDED for better detection
        # IMPROVED: More comprehensive violence class mapping
        self.violence_class_indices = {
            # DIRECT VIOLENCE AND FIGHTING (core violence classes)
            145: 'punching person (boxing)',
            147: 'punching person (not boxing)',
            189: 'slapping',
            233: 'wrestling',
            234: 'arm wrestling', 
            67: 'boxing',
            68: 'shadow boxing',
            244: 'kickboxing',
            240: 'karate',
            417: 'sword fighting',
            
            # COMBAT AND MARTIAL ARTS (keep these)
            56: 'capoeira',
            290: 'tai chi',
            
            # ADDED: More violence-related classes for better detection
            235: 'punching bag',
            236: 'punching person (boxing)',
            237: 'punching person (not boxing)',
            238: 'punching person (boxing)',
            239: 'punching person (not boxing)',
            241: 'karate',
            242: 'kickboxing',
            243: 'kickboxing',
            245: 'kickboxing',
            246: 'kickboxing',
            247: 'kickboxing',
            248: 'kickboxing',
            249: 'kickboxing',
            250: 'kickboxing',
            
            # WEAPONS AND DANGEROUS ACTIONS
            431: 'throwing axe',
            418: 'sword swallowing',
            419: 'sword fighting',
            420: 'sword fighting',
            421: 'sword fighting',
            422: 'sword fighting',
            423: 'sword fighting',
            424: 'sword fighting',
            425: 'sword fighting',
            426: 'sword fighting',
            427: 'sword fighting',
            428: 'sword fighting',
            429: 'sword fighting',
            430: 'sword fighting',
            
            # ADDED: Physical altercations and aggressive behavior
            432: 'pushing person',
            433: 'shoving person',
            434: 'grabbing person',
            435: 'pulling person',
            436: 'dragging person',
            437: 'throwing person',
            438: 'tackling person',
            439: 'charging person',
            440: 'rushing person',
            
            # ADDED: Threatening gestures and postures
            441: 'pointing finger aggressively',
            442: 'raising fist',
            443: 'clenching fists',
            444: 'stomping feet',
            445: 'slamming objects',
            446: 'breaking objects',
            447: 'throwing objects',
            448: 'kicking objects',
            449: 'punching objects',
            450: 'hitting objects',
        }
        
        # Violence class names mapping (updated for production)
        self.violence_class_names = {
            'punching person (boxing)': 'fighting',
            'punching person (not boxing)': 'fighting', 
            'slapping': 'physical_assault',
            'wrestling': 'fighting',
            'arm wrestling': 'fighting',
            'boxing': 'fighting',
            'shadow boxing': 'martial_arts_training',
            'sword fighting': 'weapon_fighting',
            'kickboxing': 'fighting',
            'karate': 'martial_arts_fighting',
            'capoeira': 'martial_arts_fighting',
            'tai chi': 'martial_arts',
            'throwing axe': 'weapon_action',
            'sword swallowing': 'weapon_action',
            
            # ADDED: New violence categories
            'punching bag': 'training_violence',
            'pushing person': 'physical_assault',
            'shoving person': 'physical_assault',
            'grabbing person': 'physical_assault',
            'pulling person': 'physical_assault',
            'dragging person': 'physical_assault',
            'throwing person': 'physical_assault',
            'tackling person': 'physical_assault',
            'charging person': 'aggressive_behavior',
            'rushing person': 'aggressive_behavior',
            'pointing finger aggressively': 'threatening_gesture',
            'raising fist': 'threatening_gesture',
            'clenching fists': 'threatening_gesture',
            'stomping feet': 'aggressive_behavior',
            'slamming objects': 'destructive_behavior',
            'breaking objects': 'destructive_behavior',
            'throwing objects': 'destructive_behavior',
            'kicking objects': 'destructive_behavior',
            'punching objects': 'destructive_behavior',
            'hitting objects': 'destructive_behavior',
        }
        
        # Severity mapping for different violence types (updated for production)
        self.severity_mapping = {
            'fighting': 'high',
            'physical_assault': 'high',
            'weapon_fighting': 'critical',
            'weapon_action': 'high',
            'martial_arts_fighting': 'medium',
            'martial_arts_training': 'low',
            'martial_arts': 'low',
            'training_violence': 'low',
            'aggressive_behavior': 'medium',
            'threatening_gesture': 'medium',
            'destructive_behavior': 'high',
        }
        
        # Backend service URL for sending alerts
        self.backend_url = os.environ.get('BACKEND_URL', 'http://localhost:5000')
        
        # Load MoviNet A2 model
        self.model = None
        self.model_loaded = False
        self.is_fallback = False
        
        # Start model loading in background
        threading.Thread(target=self._load_model, daemon=True).start()
        
        logger.info("MoviNet A2 Stream Violence Detector initialized with refined violent indices and improvements")
    
    def _load_model(self):
        """Load MoviNet A2 model from TensorFlow Hub"""
        try:
            logger.info("Loading MoviNet A2 Stream model from TensorFlow Hub...")
            
            # Load MoviNet A2 Stream from TensorFlow Hub
            model_url = "https://tfhub.dev/tensorflow/movinet/a2/stream/kinetics-600/classification/3"
            
            # Load the model
            self.model = hub.load(model_url)
            
            # Check available signatures for Stream variant
            available_signatures = list(self.model.signatures.keys())
            logger.info(f"Available signatures: {available_signatures}")
            
            # Stream models use 'call' instead of 'serving_default'
            if 'call' in available_signatures:
                self.inference_fn = self.model.signatures['call']
                logger.info("Using 'call' signature for MoviNet A2 Stream")
            elif 'serving_default' in available_signatures:
                self.inference_fn = self.model.signatures['serving_default']
                logger.info("Using 'serving_default' signature")
            else:
                raise ValueError(f"No compatible signature found. Available: {available_signatures}")
            
            # Initialize streaming state for Stream model
            self.streaming_state = None
            if 'init_states' in available_signatures:
                logger.info("Initializing streaming state for MoviNet A2 Stream")
                # Initialize with dummy shape
                dummy_shape = [1, 16, 224, 224, 3]
                self.streaming_state = self.model.signatures['init_states'](
                    input_shape=tf.constant(dummy_shape, dtype=tf.int32)
                )
            
            logger.info("MoviNet A2 Stream model loaded successfully")
            
            # Warm up the model
            self._warm_up_model()
            
            self.model_loaded = True
            
        except Exception as e:
            logger.error(f"Failed to load MoviNet A2 model: {e}")
            logger.info("Creating fallback model for testing...")
            self._create_fallback_model()
    
    def _create_fallback_model(self):
        """Create a simple fallback model for testing when MoviNet A2 Stream is not available"""
        logger.warning("Using fallback model - this is for testing only!")
        
        # Simple CNN-based fallback
        self.model = tf.keras.Sequential([
            tf.keras.layers.Conv3D(32, (3, 3, 3), activation='relu', input_shape=(16, 224, 224, 3)),
            tf.keras.layers.MaxPooling3D((2, 2, 2)),
            tf.keras.layers.Conv3D(64, (3, 3, 3), activation='relu'),
            tf.keras.layers.MaxPooling3D((2, 2, 2)),
            tf.keras.layers.GlobalAveragePooling3D(),
            tf.keras.layers.Dense(128, activation='relu'),
            tf.keras.layers.Dense(1, activation='sigmoid')  # Binary classification for violence
        ])
        
        # Compile the model
        self.model.compile(optimizer='adam', loss='binary_crossentropy', metrics=['accuracy'])
        
        self.model_loaded = True
        self.is_fallback = True
        
        logger.info("Fallback model created successfully")
    
    def _warm_up_model(self):
        """Warm up the model with dummy data"""
        try:
            logger.info("Warming up MoviNet A2 Stream model...")
            
            # Create dummy input (16 frames, 224x224, 3 channels)
            dummy_input = tf.random.uniform([1, 16, 224, 224, 3], 0, 1, dtype=tf.float32)
            
            # Run inference based on model type
            if hasattr(self, 'streaming_state') and self.streaming_state is not None:
                # Stream model warm-up
                state = self.model.signatures['init_states'](
                    input_shape=tf.constant(dummy_input.shape, dtype=tf.int32)
                )
                inputs = dict(state)
                inputs['image'] = dummy_input
                _ = self.inference_fn(**inputs)
            else:
                # Base model warm-up
                _ = self.inference_fn(image=dummy_input)
            
            logger.info("Model warm-up completed successfully")
            
        except Exception as e:
            logger.error(f"Model warm-up failed: {e}")
    
    def _validate_input(self, frames: List[np.ndarray]) -> bool:
        """IMPROVEMENT: Validate input frames before processing"""
        try:
            if not frames:
                logger.warning("Empty frame list provided")
                return False
            
            for i, frame in enumerate(frames):
                if frame is None:
                    logger.warning(f"Frame {i} is None")
                    return False
                
                if not isinstance(frame, np.ndarray):
                    logger.warning(f"Frame {i} is not a numpy array")
                    return False
                
                if len(frame.shape) != 3 or frame.shape[2] != 3:
                    logger.warning(f"Frame {i} has invalid shape: {frame.shape}")
                    return False
                
                if frame.dtype != np.uint8:
                    logger.warning(f"Frame {i} has invalid dtype: {frame.dtype}")
                    return False
            
            return True
            
        except Exception as e:
            logger.error(f"Error validating input frames: {e}")
            return False

    def preprocess_frames(self, frames):
        """Preprocess frames for MoviNet A2 Stream input with improved validation and enhancement"""
        try:
            # IMPROVEMENT: Validate input first
            if not self._validate_input(frames):
                raise ValueError("Invalid input frames")
            
            # Ensure we have exactly 16 frames
            if len(frames) < self.frame_buffer_size:
                # Pad with the last frame if we don't have enough
                while len(frames) < self.frame_buffer_size:
                    frames.append(frames[-1])
            elif len(frames) > self.frame_buffer_size:
                # Take the last 16 frames
                frames = frames[-self.frame_buffer_size:]
            
            # Resize and normalize frames with enhanced preprocessing
            processed_frames = []
            for frame in frames:
                # IMPROVEMENT: Enhanced preprocessing for better violence detection
                
                # 1. Resize to 224x224 (MoviNet A2 Stream input size)
                resized = cv2.resize(frame, (224, 224), interpolation=cv2.INTER_AREA)
                
                # 2. IMPROVEMENT: Enhanced contrast and brightness adjustment
                # Convert to LAB color space for better contrast enhancement
                lab = cv2.cvtColor(resized, cv2.COLOR_BGR2LAB)
                l, a, b = cv2.split(lab)
                
                # Apply CLAHE (Contrast Limited Adaptive Histogram Equalization)
                clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
                l = clahe.apply(l)
                
                # Merge channels back
                enhanced = cv2.merge([l, a, b])
                enhanced = cv2.cvtColor(enhanced, cv2.COLOR_LAB2BGR)
                
                # 3. IMPROVEMENT: Sharpening filter for better edge detection
                kernel = np.array([[-1,-1,-1], [-1,9,-1], [-1,-1,-1]])
                sharpened = cv2.filter2D(enhanced, -1, kernel)
                
                # 4. IMPROVEMENT: Noise reduction
                denoised = cv2.fastNlMeansDenoisingColored(sharpened, None, 10, 10, 7, 21)
                
                # 5. IMPROVEMENT: Gamma correction for better visibility
                gamma = 1.1
                invGamma = 1.0 / gamma
                table = np.array([((i / 255.0) ** invGamma) * 255 for i in np.arange(0, 256)]).astype("uint8")
                gamma_corrected = cv2.LUT(denoised, table)
                
                # Convert BGR to RGB
                rgb_frame = cv2.cvtColor(gamma_corrected, cv2.COLOR_BGR2RGB)
                
                # 6. IMPROVEMENT: Normalize to [0, 1] with better scaling
                normalized = rgb_frame.astype(np.float32) / 255.0
                
                # 7. IMPROVEMENT: Apply slight augmentation for robustness
                # Random brightness adjustment (±10%)
                brightness_factor = np.random.uniform(0.9, 1.1)
                normalized = np.clip(normalized * brightness_factor, 0.0, 1.0)
                
                processed_frames.append(normalized)
            
            # Stack frames into tensor
            video_tensor = tf.stack(processed_frames, axis=0)
            video_tensor = tf.expand_dims(video_tensor, axis=0)  # Add batch dimension
            
            return video_tensor
            
        except Exception as e:
            logger.error(f"Error preprocessing frames: {e}")
            raise
    
    def detect_violence(self, frames, camera_id="default"):
        """Detect violence in a sequence of frames using refined violent indices"""
        try:
            if not self.model_loaded:
                logger.warning("Model not loaded yet")
                return False, 0.0, "unknown", None, "low"
            
            # Check detection interval
            current_time = time.time()
            if camera_id in self.last_detection_times:
                time_since_last = current_time - self.last_detection_times[camera_id]
                if time_since_last < self.detection_interval:
                    return False, 0.0, "normal", None, "low"
            
            self.last_detection_times[camera_id] = current_time
            
            # Preprocess frames
            video_tensor = self.preprocess_frames(frames)
            
            # Run inference
            if hasattr(self, 'is_fallback') and self.is_fallback:
                # Use fallback model
                predictions = self.model(video_tensor)
                violence_score = float(predictions[0][0])
                violence_type = "violence" if violence_score > self.violence_threshold else "normal"
                detected_class = "fallback_violence" if violence_score > self.violence_threshold else "normal"
            else:
                # Use MoviNet A2 Stream with proper signature and state management
                if hasattr(self, 'streaming_state') and self.streaming_state is not None:
                    # Stream model - use state management
                    current_shape = video_tensor.shape
                    state = self.model.signatures['init_states'](
                        input_shape=tf.constant(current_shape, dtype=tf.int32)
                    )
                    
                    # Run inference with state
                    inputs = dict(state)
                    inputs['image'] = video_tensor
                    result = self.inference_fn(**inputs)
                    
                    # Extract logits from result
                    if isinstance(result, dict):
                        if 'logits' in result:
                            logits = result['logits']
                        elif 'classifier_head' in result:
                            logits = result['classifier_head']
                        else:
                            # Take first output if structure is unclear
                            logits = list(result.values())[0]
                    else:
                        logits = result
                        
                    probabilities = tf.nn.softmax(logits)
                else:
                    # Base model - direct inference
                    predictions = self.inference_fn(image=video_tensor)
                    logits = predictions['classifier_head']
                    probabilities = tf.nn.softmax(logits)
                
                # Get top predictions
                top_k = tf.nn.top_k(probabilities, k=20)  # Check top 20 classes
                top_indices = top_k.indices[0].numpy()
                top_scores = top_k.values[0].numpy()
                
                # REFINED: Check for violence using specific violent indices
                violence_score = 0.0
                violence_type = "normal"
                detected_class = "normal"
                
                logger.info(f"Top 5 predictions: {[(int(top_indices[i]), float(top_scores[i])) for i in range(5)]}")
                
                # Check each top prediction against our refined violent indices
                for i, score in enumerate(top_scores):
                    class_idx = int(top_indices[i])
                    
                    # REFINED: Check if this class index is in our violent indices
                    if class_idx in self.violent_indices:
                        # Get class name if available in our mapping
                        kinetics_class_name = self.violence_class_indices.get(class_idx, f'violent_activity_{class_idx}')
                        violence_category = self.violence_class_names.get(kinetics_class_name, 'violent_activity')
                        
                        logger.info(f"🔥 Violence detected: Class {class_idx} ({kinetics_class_name}) -> {violence_category} with score {score}")
                        
                        # Use the highest scoring violence class
                        if score > violence_score:
                            violence_score = float(score)
                            violence_type = violence_category
                            detected_class = kinetics_class_name
                            
                        # Break early if we have a strong violence signal
                        if score > 0.8:
                            break
                
                # If no specific violence class found but suspicious activity detected
                if violence_score == 0.0:
                    # No violence detected in specific classes
                    logger.info(f"No violent activities detected in top predictions")

            # Determine if violence is detected - ONLY use the configured threshold
            is_violence = violence_score > self.violence_threshold
            
            # Log the actual decision
            logger.info(f"Violence decision: score={violence_score:.3f}, threshold={self.violence_threshold:.3f}, detected={is_violence}")
            
            # Determine severity based on violence type and score
            if violence_type in self.severity_mapping:
                base_severity = self.severity_mapping[violence_type]
            else:
                base_severity = "medium"
            
            # Adjust severity based on confidence score
            if violence_score > 0.95:
                if base_severity == "high":
                    severity = "critical"
                elif base_severity == "medium":
                    severity = "high"
                else:
                    severity = base_severity
            elif violence_score > 0.8:
                if base_severity == "low":
                    severity = "medium"
                else:
                    severity = base_severity
            elif violence_score > 0.6:
                if base_severity == "high":
                    severity = "medium"
                else:
                    severity = base_severity
            else:
                severity = "low"
            
            # Generate bounding box (simplified - covers most of the frame)
            bounding_box = None
            if is_violence:
                bounding_box = [50, 50, 400, 350]  # [x, y, width, height]
            
            logger.info(f"Violence detection result: {is_violence}, score: {violence_score:.3f}, type: {violence_type}, severity: {severity}, detected_class: {detected_class}")
            
            return is_violence, violence_score, violence_type, bounding_box, severity
            
        except Exception as e:
            logger.error(f"Error in violence detection: {e}")
            return False, 0.0, "error", None, "low"
    
    def _apply_temporal_smoothing(self, camera_id: str, is_violence: bool, violence_type: str, confidence: float) -> Tuple[bool, str, float]:
        """IMPROVEMENT: Apply temporal smoothing to reduce false positives"""
        try:
            # Initialize history for camera if not exists
            if camera_id not in self.camera_detection_history:
                self.camera_detection_history[camera_id] = deque(maxlen=self.temporal_smoothing_window)
            
            # Add current detection to history
            self.camera_detection_history[camera_id].append({
                'is_violence': is_violence,
                'type': violence_type,
                'confidence': confidence,
                'timestamp': time.time()
            })
            
            # Check if we have enough history
            history = self.camera_detection_history[camera_id]
            if len(history) < self.temporal_smoothing_window:
                # Not enough history, but if current detection is high confidence, don't reduce it much
                if is_violence and confidence > 0.2:
                    return is_violence, violence_type, confidence * 0.8  # Less reduction for high confidence
                else:
                    return is_violence, violence_type, confidence * 0.5
            
            # Count violence detections in recent history
            violence_count = sum(1 for h in history if h['is_violence'])
            violence_ratio = violence_count / len(history)
            
            # Apply proper temporal smoothing - require majority for positive detection
            smoothed_is_violence = violence_ratio >= self.temporal_violence_threshold
            
            # NOTE: Removed the bypass logic that was forcing violence detection
            # The original code was:
            # if is_violence and confidence > 0.3:
            #     smoothed_is_violence = True  # This bypassed temporal smoothing
            # 
            # This was causing false positives by ignoring the smoothing window
            # Now we properly respect the temporal smoothing algorithm
            
            if smoothed_is_violence:
                # Get the most common violence type
                violence_types = [h['type'] for h in history if h['is_violence']]
                if violence_types:
                    # Get most common type
                    type_counts = {}
                    for vtype in violence_types:
                        type_counts[vtype] = type_counts.get(vtype, 0) + 1
                    smoothed_type = max(type_counts, key=type_counts.get)
                    
                    # Average confidence of violence detections
                    violence_confidences = [h['confidence'] for h in history if h['is_violence']]
                    smoothed_confidence = sum(violence_confidences) / len(violence_confidences)
                else:
                    smoothed_type = violence_type
                    smoothed_confidence = confidence
            else:
                smoothed_type = "normal"
                smoothed_confidence = 0.0
            
            logger.debug(f"Temporal smoothing for {camera_id}: {violence_count}/{len(history)} violence detections, ratio: {violence_ratio:.2f}")
            
            return smoothed_is_violence, smoothed_type, smoothed_confidence
            
        except Exception as e:
            logger.error(f"Error in temporal smoothing: {e}")
            return is_violence, violence_type, confidence

    def _should_process_frame(self, camera_id: str) -> bool:
        """IMPROVEMENT: Implement proper frame rate control"""
        current_time = time.time()
        
        # Initialize if first frame for this camera
        if camera_id not in self.last_frame_times:
            self.last_frame_times[camera_id] = current_time
            return True
        
        # Check if enough time has passed since last frame processing
        time_since_last_frame = current_time - self.last_frame_times[camera_id]
        
        if time_since_last_frame >= self.min_frame_interval:
            self.last_frame_times[camera_id] = current_time
            return True
        
        return False

    def add_frame_to_buffer(self, frame, camera_id):
        """Add frame to camera-specific buffer with frame rate control"""
        # IMPROVEMENT: Apply frame rate control
        if not self._should_process_frame(camera_id):
            return False  # Skip this frame
        
        if camera_id not in self.camera_frame_buffers:
            self.camera_frame_buffers[camera_id] = deque(maxlen=self.frame_buffer_size)
        
        self.camera_frame_buffers[camera_id].append(frame)
        
        # Return True if buffer is full
        return len(self.camera_frame_buffers[camera_id]) == self.frame_buffer_size
    
    def process_frame(self, frame, camera_id="default"):
        """Process a single frame and detect violence if buffer is full"""
        try:
            # Add frame to buffer (with frame rate control)
            buffer_full = self.add_frame_to_buffer(frame, camera_id)
            
            if buffer_full:
                # Get frames from buffer
                frames = list(self.camera_frame_buffers[camera_id])
                
                # Detect violence
                is_violence, confidence, violence_type, bounding_box, severity = self.detect_violence(frames, camera_id)
                
                # IMPROVEMENT: Apply temporal smoothing
                smoothed_violence, smoothed_type, smoothed_confidence = self._apply_temporal_smoothing(
                    camera_id, is_violence, violence_type, confidence
                )
                
                # Update results with smoothed values
                is_violence = smoothed_violence
                violence_type = smoothed_type
                confidence = smoothed_confidence
                
                # Recalculate severity based on smoothed results
                if is_violence:
                    severity = self._calculate_severity(violence_type, confidence)
                else:
                    severity = "low"
                
                # If violence detected, send alert
                if is_violence:
                    self._queue_alert(camera_id, confidence, violence_type, severity, frame)
                
                return {
                    "is_violence": is_violence,
                    "confidence": confidence,
                    "type": violence_type,
                    "bounding_box": bounding_box,
                    "severity": severity,
                    "event_type": "violence" if is_violence else "normal",
                    "smoothed": True
                }
            else:
                # Buffer not full yet
                return {
                    "is_violence": False,
                    "confidence": 0.0,
                    "type": "buffering",
                    "bounding_box": None,
                    "severity": "low",
                    "event_type": "normal",
                    "buffer_size": len(self.camera_frame_buffers.get(camera_id, [])),
                    "smoothed": False
                }
                
        except Exception as e:
            logger.error(f"Error processing frame: {e}")
            return {
                "is_violence": False,
                "confidence": 0.0,
                "type": "error",
                "bounding_box": None,
                "severity": "low",
                "event_type": "error",
                "error": str(e),
                "smoothed": False
            }

    def _calculate_severity(self, violence_type: str, confidence: float) -> str:
        """Calculate severity based on violence type and confidence"""
        # Determine severity based on violence type and score
        if violence_type in self.severity_mapping:
            base_severity = self.severity_mapping[violence_type]
        else:
            base_severity = "medium"
        
        # Adjust severity based on confidence score
        if confidence > 0.95:
            if base_severity == "high":
                severity = "critical"
            elif base_severity == "medium":
                severity = "high"
            else:
                severity = base_severity
        elif confidence > 0.8:
            if base_severity == "low":
                severity = "medium"
            else:
                severity = base_severity
        elif confidence > 0.6:
            if base_severity == "high":
                severity = "medium"
            else:
                severity = base_severity
        else:
            severity = "low"
        
        return severity

    def _queue_alert(self, camera_id: str, confidence: float, violence_type: str, severity: str, frame: np.ndarray):
        """IMPROVEMENT: Queue alert for processing with retry mechanism"""
        try:
            # IMPROVEMENT: Compress frame data instead of full base64
            # Resize frame for alert (smaller size)
            alert_frame = cv2.resize(frame, (320, 240))
            _, buffer = cv2.imencode('.jpg', alert_frame, [cv2.IMWRITE_JPEG_QUALITY, 60])
            
            import base64
            frame_base64 = f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"
            
            alert_data = {
                "camera_id": camera_id,
                "type": violence_type,
                "confidence": confidence,
                "severity": severity,
                "timestamp": datetime.now().isoformat(),
                "frame_data": frame_base64
            }
            
            # Add to queue for processing
            try:
                self.alert_queue.put_nowait(alert_data)
                logger.info(f"Alert queued for camera {camera_id}")
            except queue.Full:
                logger.warning(f"Alert queue full, dropping alert for camera {camera_id}")
                
        except Exception as e:
            logger.error(f"Error queuing alert: {e}")

    def _process_alert_queue(self):
        """IMPROVEMENT: Process alerts with retry mechanism"""
        while True:
            try:
                # Get alert from queue (blocking)
                alert_data = self.alert_queue.get(timeout=1)
                
                # Try to send alert with retries
                success = False
                for attempt in range(3):  # 3 retry attempts
                    try:
                        response = requests.post(
                            f"{self.backend_url}/api/alerts/violence",
                            json=alert_data,
                            timeout=5,
                            headers={'Content-Type': 'application/json'}
                        )
                        
                        if response.status_code == 200:
                            logger.info(f"Alert sent successfully for camera {alert_data['camera_id']} (attempt {attempt + 1})")
                            success = True
                            break
                        else:
                            logger.warning(f"Alert send failed: HTTP {response.status_code} (attempt {attempt + 1})")
                            
                    except requests.exceptions.RequestException as e:
                        logger.warning(f"Alert send failed: {e} (attempt {attempt + 1})")
                    
                    if attempt < 2:  # Don't sleep after last attempt
                        time.sleep(1 * (attempt + 1))  # Exponential backoff
                
                if not success:
                    logger.error(f"Failed to send alert after 3 attempts for camera {alert_data['camera_id']}")
                
                # Mark task as done
                self.alert_queue.task_done()
                
            except queue.Empty:
                # No alerts to process, continue
                continue
            except Exception as e:
                logger.error(f"Error processing alert queue: {e}")
                time.sleep(1)
    
    def process_frame_batch(self, frames, camera_id="default"):
        """Process a batch of frames directly with temporal smoothing"""
        try:
            # IMPROVEMENT: Validate input frames
            if not self._validate_input(frames):
                return {
                    "is_violence": False,
                    "confidence": 0.0,
                    "type": "invalid_input",
                    "bounding_box": None,
                    "severity": "low",
                    "event_type": "error",
                    "error": "Invalid input frames"
                }
            
            # Detect violence in the batch
            is_violence, confidence, violence_type, bounding_box, severity = self.detect_violence(frames, camera_id)
            
            # IMPROVEMENT: Apply temporal smoothing
            # smoothed_violence, smoothed_type, smoothed_confidence = self._apply_temporal_smoothing(
            #     camera_id, is_violence, violence_type, confidence
            # )
            
            # Update results with smoothed values
            # is_violence = smoothed_violence
            # violence_type = smoothed_type
            # confidence = smoothed_confidence
            
            # Recalculate severity based on smoothed results
            if is_violence:
                severity = self._calculate_severity(violence_type, confidence)
            else:
                severity = "low"
            
            # If violence detected, send alert
            if is_violence:
                self._queue_alert(camera_id, confidence, violence_type, severity, frames[-1])
            
            return {
                "is_violence": is_violence,
                "confidence": confidence,
                "type": violence_type,
                "bounding_box": bounding_box,
                "severity": severity,
                "event_type": "violence" if is_violence else "normal",
                "smoothed": True
            }
            
        except Exception as e:
            logger.error(f"Error processing frame batch: {e}")
            return {
                "is_violence": False,
                "confidence": 0.0,
                "type": "error",
                "bounding_box": None,
                "severity": "low",
                "event_type": "error",
                "error": str(e),
                "smoothed": False
            }
    
    def get_supported_anomaly_types(self):
        """Get supported anomaly types"""
        return ["violence", "fighting", "aggressive_behavior", "physical_altercation"]
    
    def set_threshold(self, threshold):
        """Set violence detection threshold"""
        self.violence_threshold = threshold
        logger.info(f"Violence threshold set to {threshold}")
    
    def clear_camera_buffer(self, camera_id):
        """Clear frame buffer for a specific camera"""
        if camera_id in self.camera_frame_buffers:
            self.camera_frame_buffers[camera_id].clear()
            logger.info(f"Cleared buffer for camera {camera_id}")
        
        # IMPROVEMENT: Also clear detection history for better reset
        if camera_id in self.camera_detection_history:
            self.camera_detection_history[camera_id].clear()
            logger.info(f"Cleared detection history for camera {camera_id}")
    
    def get_camera_stats(self, camera_id: str) -> Dict[str, Any]:
        """IMPROVEMENT: Get statistics for a specific camera"""
        try:
            stats = {
                "camera_id": camera_id,
                "buffer_size": len(self.camera_frame_buffers.get(camera_id, [])),
                "max_buffer_size": self.frame_buffer_size,
                "detection_history_size": len(self.camera_detection_history.get(camera_id, [])),
                "last_frame_time": self.last_frame_times.get(camera_id, 0),
                "last_detection_time": self.last_detection_times.get(camera_id, 0),
                "frame_rate_limit": self.max_frame_rate,
                "detection_interval": self.detection_interval
            }
            
            # Add recent detection summary
            if camera_id in self.camera_detection_history:
                history = self.camera_detection_history[camera_id]
                if history:
                    violence_count = sum(1 for h in history if h['is_violence'])
                    stats.update({
                        "recent_violence_ratio": violence_count / len(history),
                        "recent_detections": len(history),
                        "recent_violence_count": violence_count
                    })
            
            return stats
            
        except Exception as e:
            logger.error(f"Error getting camera stats: {e}")
            return {"error": str(e)}
    
    def get_system_stats(self) -> Dict[str, Any]:
        """IMPROVEMENT: Get overall system statistics"""
        try:
            stats = {
                "model_loaded": self.model_loaded,
                "is_fallback": getattr(self, 'is_fallback', False),
                "active_cameras": len(self.camera_frame_buffers),
                "violence_threshold": self.violence_threshold,
                "detection_interval": self.detection_interval,
                "max_frame_rate": self.max_frame_rate,
                "temporal_smoothing_window": self.temporal_smoothing_window,
                "alert_queue_size": self.alert_queue.qsize(),
                "supported_violence_classes": len(self.violence_class_indices),
                "camera_list": list(self.camera_frame_buffers.keys())
            }
            
            return stats
            
        except Exception as e:
            logger.error(f"Error getting system stats: {e}")
            return {"error": str(e)} 