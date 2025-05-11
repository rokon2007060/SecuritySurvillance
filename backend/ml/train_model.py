import os
import cv2
import numpy as np
from SecuritySurvillance.ml_service.app.services.anomaly_detector import AnomalyDetector
import tensorflow as tf
from sklearn.model_selection import train_test_split

def create_sample_data(output_dir, num_samples=100):
    """Create sample data for training if no real data is available"""
    os.makedirs(os.path.join(output_dir, 'normal/images'), exist_ok=True)
    os.makedirs(os.path.join(output_dir, 'anomaly/images'), exist_ok=True)

    # Create normal samples (simple patterns)
    for i in range(num_samples):
        img = np.ones((64, 64, 3)) * 255  # White background
        # Add some normal patterns (e.g., lines, circles)
        cv2.line(img, (10, 10), (54, 54), (0, 0, 0), 2)
        cv2.circle(img, (32, 32), 20, (0, 0, 0), 2)
        cv2.imwrite(os.path.join(output_dir, f'normal/images/normal_{i}.jpg'), img)

    # Create anomaly samples (random noise and irregular patterns)
    for i in range(num_samples):
        img = np.random.randint(0, 255, (64, 64, 3), dtype=np.uint8)
        # Add some irregular patterns
        cv2.rectangle(img, (10, 10), (50, 50), (255, 0, 0), -1)
        cv2.imwrite(os.path.join(output_dir, f'anomaly/images/anomaly_{i}.jpg'), img)

def main():
    # Create data directories
    data_dir = os.path.join(os.path.dirname(__file__), 'data')
    model_dir = os.path.join(os.path.dirname(__file__), 'models')
    os.makedirs(data_dir, exist_ok=True)
    os.makedirs(model_dir, exist_ok=True)

    # Create sample data if needed
    if not os.path.exists(os.path.join(data_dir, 'normal')) or \
       not os.path.exists(os.path.join(data_dir, 'anomaly')):
        print("Creating sample training data...")
        create_sample_data(data_dir)

    # Initialize the anomaly detector
    detector = AnomalyDetector()

    # Train the model
    print("Training model...")
    try:
        detector.train(
            normal_frames_path=os.path.join(data_dir, 'normal'),
            anomaly_frames_path=os.path.join(data_dir, 'anomaly')
        )
        
        # Save the trained model
        model_path = os.path.join(model_dir, 'anomaly_model.h5')
        detector.save_model(model_path)
        print(f"Model saved to {model_path}")

        # Test the model
        print("\nTesting model...")
        test_img_path = os.path.join(data_dir, 'normal/images/normal_0.jpg')
        if os.path.exists(test_img_path):
            test_img = cv2.imread(test_img_path)
            is_anomaly, score = detector.detect_anomaly(test_img)
            print(f"Test Results:")
            print(f"Is Anomaly: {is_anomaly}")
            print(f"Anomaly Score: {score:.4f}")

    except Exception as e:
        print(f"Error during training: {str(e)}")

if __name__ == "__main__":
    main() 