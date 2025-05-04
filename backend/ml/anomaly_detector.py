import cv2
import numpy as np
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Conv2D, MaxPooling2D, Flatten, Dense, Dropout
from tensorflow.keras.preprocessing.image import ImageDataGenerator

class AnomalyDetector:
    def __init__(self):
        self.model = self._build_model()
        self.threshold = 0.7
        self.frame_history = []
        self.max_history = 10

    def _build_model(self):
        model = Sequential([
            Conv2D(32, (3, 3), activation='relu', input_shape=(64, 64, 3)),
            MaxPooling2D((2, 2)),
            Conv2D(64, (3, 3), activation='relu'),
            MaxPooling2D((2, 2)),
            Conv2D(64, (3, 3), activation='relu'),
            Flatten(),
            Dense(64, activation='relu'),
            Dropout(0.5),
            Dense(1, activation='sigmoid')
        ])

        model.compile(optimizer='adam',
                     loss='binary_crossentropy',
                     metrics=['accuracy'])
        return model

    def preprocess_frame(self, frame):
        # Resize frame to 64x64
        frame = cv2.resize(frame, (64, 64))
        # Normalize pixel values
        frame = frame / 255.0
        return frame

    def detect_anomaly(self, frame):
        # Preprocess the frame
        processed_frame = self.preprocess_frame(frame)
        
        # Add frame to history
        self.frame_history.append(processed_frame)
        if len(self.frame_history) > self.max_history:
            self.frame_history.pop(0)

        # Create sequence of frames
        if len(self.frame_history) < self.max_history:
            return False, 0.0

        sequence = np.array(self.frame_history)
        sequence = np.expand_dims(sequence, axis=0)

        # Predict anomaly score
        anomaly_score = self.model.predict(sequence)[0][0]

        # Check if anomaly is detected
        is_anomaly = anomaly_score > self.threshold

        return is_anomaly, anomaly_score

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