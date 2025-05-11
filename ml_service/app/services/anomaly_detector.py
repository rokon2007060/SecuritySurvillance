import cv2
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import load_model
import os

class AnomalyDetector:
    def __init__(self):
        self.model = self._load_model()
        # Lower threshold to make it more sensitive
        self.threshold = 0.4  # Lower from 0.7 to detect more events
        print(f"AnomalyDetector initialized with threshold: {self.threshold}")

    def _load_model(self):
        model_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                                'models', 'anomaly_model.h5')
        print(f"Loading model from: {model_path}")
        return load_model(model_path)

    def preprocess_frame(self, frame):
        # Resize frame to 64x64
        frame = cv2.resize(frame, (64, 64))
        # Normalize pixel values
        frame = frame / 255.0
        return frame

    def detect_anomaly(self, frame):
        print(f"Detecting anomaly in frame shape: {frame.shape}")
        
        # Preprocess the frame
        processed_frame = self.preprocess_frame(frame)
        
        # Reshape for model input (add batch dimension)
        processed_frame = np.expand_dims(processed_frame, axis=0)
        print(f"Processed frame shape: {processed_frame.shape}")
        
        # Make prediction
        anomaly_score = self.model.predict(processed_frame)[0][0]
        print(f"Anomaly score: {anomaly_score}, threshold: {self.threshold}")
        
        # Check if anomaly is detected
        is_anomaly = anomaly_score > self.threshold
        
        # Simulated anomaly for testing (uncomment to test)
        # if np.random.random() < 0.05:  # 5% chance of simulated anomaly
        #     print("SIMULATED ANOMALY DETECTED!")
        #     is_anomaly = True
        #     anomaly_score = 0.85
        
        return bool(is_anomaly), float(anomaly_score)

    def train(self, normal_frames_path, anomaly_frames_path):
        # Create data generators
        datagen = ImageDataGenerator(rescale=1./255)

        train_generator = datagen.flow_from_directory(
            normal_frames_path,
            target_size=(64, 64),
            batch_size=32,
            class_mode='binary'
        )

        anomaly_generator = datagen.flow_from_directory(
            anomaly_frames_path,
            target_size=(64, 64),
            batch_size=32,
            class_mode='binary'
        )

        # Train the model
        self.model.fit(
            train_generator,
            steps_per_epoch=len(train_generator),
            epochs=10,
            validation_data=anomaly_generator,
            validation_steps=len(anomaly_generator)
        )

    def save_model(self, path):
        self.model.save(path)

    def load_model(self, path):
        self.model = tf.keras.models.load_model(path) 