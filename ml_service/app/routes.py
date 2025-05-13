from flask import Blueprint, request, jsonify
from app.services.violence_detector import ViolenceDetector
import cv2
import numpy as np
import base64
import os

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

@main.route('/test-video', methods=['GET'])
def test_video():
    try:
        # Path to test video file
        video_path = os.path.join('resources', 'violence.mp4')
        
        if not os.path.exists(video_path):
            print(f"Error: Test video not found at {video_path}")
            return jsonify({"error": f"Test video not found at {video_path}"}), 404
            
        print(f"Processing test video from {video_path}")
        
        # Check if this is a deterministic test
        use_deterministic = request.args.get('deterministic', 'false').lower() == 'true'
        
        if use_deterministic:
            # Create a deterministic test pattern - violence in middle frames
            results = []
            total_frames = 80
            
            for i in range(0, total_frames, 8):
                # Violence occurs in the middle of the video (frames 32-56)
                is_violence = 32 <= i <= 56
                
                results.append({
                    "frame": i,
                    "is_anomaly": is_violence,
                    "confidence": 0.85 if is_violence else 0.0,
                    "type": "fighting" if is_violence else "unknown"
                })
                
            return jsonify({
                "video_path": video_path,
                "frames_processed": total_frames,
                "results": results,
                "violence_detected": any(r["is_anomaly"] for r in results)
            })
        
        # Regular processing with the video file
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            print("Error: Could not open test video")
            return jsonify({"error": "Could not open test video"}), 500
            
        frame_count = 0
        results = []
        
        # Process frames
        while frame_count < 100:
            ret, frame = cap.read()
            if not ret:
                break
                
            # Process every 8th frame
            if frame_count % 8 == 0:
                is_violence, score, violence_type = detector.detect_violence(frame)
                results.append({
                    "frame": frame_count,
                    "is_anomaly": bool(is_violence),
                    "confidence": float(score),
                    "type": violence_type
                })
                
                # If we detect violence with high confidence, stop processing
                if is_violence and score > 0.7:
                    break
                    
            frame_count += 1
            
        cap.release()
        
        # Return the results
        return jsonify({
            "video_path": video_path,
            "frames_processed": frame_count,
            "results": results,
            "violence_detected": any(r["is_anomaly"] for r in results)
        })
        
    except Exception as e:
        print(f"Error in test video: {str(e)}")
        return jsonify({"error": str(e)}), 500
