from flask import Blueprint, request, jsonify
from app.services.violence_detector import ViolenceDetector
import cv2
import numpy as np
import base64

main = Blueprint('main', __name__)
detector = ViolenceDetector()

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
                
            # Detect violence
            is_violence, score, violence_type = detector.detect_violence(frame)
            
            print(f"Detection result: is_violence={is_violence}, score={score}, type={violence_type}")
            
            return jsonify({
                "is_anomaly": bool(is_violence),
                "confidence": float(score),
                "type": violence_type
            })
        except Exception as e:
            print(f"Error processing frame: {str(e)}")
            return jsonify({"error": f"Error processing frame: {str(e)}"}), 500
            
    except Exception as e:
        print(f"Error in detect_anomaly route: {str(e)}")
        return jsonify({"error": str(e)}), 500
