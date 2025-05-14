import cv2
import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import os
from collections import deque
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ViolenceDetector')

class ViolenceDetector:
    def __init__(self):
        # Initialize frame buffer for temporal processing
        self.frame_buffer = deque(maxlen=16)
        self.threshold = 0.5  # Threshold for violence detection
        
        # Violence-related class mapping for output
        self.violence_classes = {
            'fighting': 0,
            'punching': 1, 
            'kicking': 2,
            'pushing': 3,
            'slapping': 4
        }
        
        # Reverse mapping for prediction results
        self.index_to_class = {v: k for k, v in self.violence_classes.items()}
        
        # Load the model
        self.model = self._load_model()
        
        logger.info("Violence detector initialized successfully")

    def _load_model(self):
        """Load the MoViNet model from TF Hub with error handling and CPU fallback"""
        try:
            # Suppress TensorFlow warnings about hardware instructions
            os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'
            
            # First try loading MoViNet
            try:
                logger.info("Loading MoViNet A2 model from TF Hub...")
                hub_url = "https://tfhub.dev/tensorflow/movinet/a2/base/kinetics-600/classification/3"
                model = hub.load(hub_url)
                logger.info(f"Successfully loaded MoViNet model from {hub_url}")
                return model
            except Exception as e:
                logger.warning(f"Failed to load MoViNet model: {e}")
                logger.info("Falling back to alternative model...")
                
                # Attempt to load a lighter model as fallback
                try:
                    # Try loading a simpler model or use a locally saved model if available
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
            tf.keras.layers.Dense(len(self.violence_classes), activation='softmax')
        ])
        
        model.compile(
            optimizer='adam',
            loss='sparse_categorical_crossentropy',
            metrics=['accuracy']
        )
        
        return model

    def preprocess_frame(self, frame):
        """Preprocess frame for model input"""
        try:
            # Resize frame to 224x224
            frame = cv2.resize(frame, (224, 224))
            
            # Convert BGR to RGB (TensorFlow models expect RGB)
            frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            
            # Normalize pixel values based on model requirements
            frame = frame / 255.0
            
            return frame
        except Exception as e:
            logger.error(f"Error preprocessing frame: {e}")
            # Return a black frame as fallback
            return np.zeros((224, 224, 3))

    def get_bounding_box(self, frame):
        """Extract bounding box for regions of interest"""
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

    def detect_violence(self, frame):
        """Detect violence in a single frame, using temporal information from buffer"""
        try:
            # Preprocess the frame
            processed_frame = self.preprocess_frame(frame)
            
            # Add to frame buffer
            self.frame_buffer.append(processed_frame)
            
            # Only predict when we have enough frames
            if len(self.frame_buffer) < self.frame_buffer.maxlen:
                logger.info(f"Building frame buffer: {len(self.frame_buffer)}/{self.frame_buffer.maxlen}")
                return False, 0.0, "unknown", None, "low"
            
            # Get bounding box for region of interest
            bounding_box = self.get_bounding_box(frame)
            
            # Prepare batch for prediction
            batch = np.array(list(self.frame_buffer))
            batch = np.expand_dims(batch, axis=0)  # Add batch dimension
            
            # Model inference
            try:
                # Check if using MoViNet from TF Hub
                if isinstance(self.model, hub.KerasLayer) or hasattr(self.model, 'signatures'):
                    # MoViNet inference
                    if hasattr(self.model, 'signatures'):
                        infer = self.model.signatures['serving_default']
                        outputs = infer(tf.constant(batch, dtype=tf.float32))
                        # Extract relevant outputs based on the model's signature
                        probabilities = tf.nn.softmax(outputs['output_0']).numpy()[0]
                    else:
                        # Using Keras layer
                        probabilities = self.model(batch).numpy()[0]
                else:
                    # Regular Keras model
                    probabilities = self.model.predict(batch)[0]
                
                # Find the class with highest probability
                max_prob_index = np.argmax(probabilities[:len(self.violence_classes)])
                max_prob = probabilities[max_prob_index]
                
                # Map to violence type based on our classes
                violence_type = self.index_to_class.get(max_prob_index, "unknown")
                
                # Determine severity level based on confidence
                severity = "low"
                if max_prob > 0.7:
                    severity = "high"
                elif max_prob > 0.5:
                    severity = "medium"
                
                logger.info(f"Violence detection: {violence_type}, score: {max_prob:.4f}, severity: {severity}")
                
                # Return result with bounding box and severity
                is_violence = max_prob > self.threshold
                return bool(is_violence), float(max_prob), violence_type, bounding_box, severity
                
            except Exception as e:
                logger.error(f"Error during model inference: {e}")
                # Return a sensible fallback
                return False, 0.0, "unknown", bounding_box, "low"
                
        except Exception as e:
            logger.error(f"Error in violence detection: {e}")
            return False, 0.0, "unknown", None, "low"
