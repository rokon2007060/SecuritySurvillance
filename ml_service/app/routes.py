from flask import Blueprint, request, jsonify
from app.services.anomaly_detector import AnomalyDetector
import cv2
import numpy as np
import base64
import random

main = Blueprint('main', __name__)
detector = AnomalyDetector()

@main.route('/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy"})

@main.route('/detect', methods=['POST'])
def detect_anomaly():
    try:
        # Get frame data from request
        data = request.json
        frame_data = data.get('frame')
        
        if not frame_data:
            print("Error: No frame data provided")
            return jsonify({"error": "No frame data provided"}), 400
            
        print("Received frame for processing")
            
        try:
            # Decode base64 frame
            frame_bytes = base64.b64decode(frame_data.split(',')[1])
            nparr = np.frombuffer(frame_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if frame is None:
                print("Error: Invalid image data")
                return jsonify({"error": "Invalid image data"}), 400
                
            # Detect anomaly
            is_anomaly, score = detector.detect_anomaly(frame)
            
            print(f"Detection result: is_anomaly={is_anomaly}, score={score}")
            
            # Uncomment for testing
            # For testing, randomly create anomalies
            # if random.random() < 0.1:  # 10% chance
            #     is_anomaly = True
            #     score = 0.8
            #     print("TEST ANOMALY GENERATED")
            
            return jsonify({
                "is_anomaly": bool(is_anomaly),
                "confidence": float(score)
            })
        except Exception as e:
            print(f"Error processing frame: {str(e)}")
            return jsonify({"error": f"Error processing frame: {str(e)}"}), 500
            
    except Exception as e:
        print(f"Error in detect_anomaly route: {str(e)}")
        return jsonify({"error": str(e)}), 500
