from flask import Blueprint, request, jsonify
from app.services.violence_detector import ViolenceDetector
import cv2
import numpy as np
import base64
import os
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ML_Service')

main = Blueprint('main', __name__)
detector = ViolenceDetector()

@main.route('/health', methods=['GET'])
def health_check():
    logger.info("Health check endpoint called")
    return jsonify({"status": "healthy", "model_info": "MoViNet A2"})

@main.route('/detect', methods=['POST'])
def detect_anomaly():
    try:
        # Get frame data from request
        data = request.json
        frame_data = data.get('frame')
        
        if not frame_data:
            logger.error("No frame data provided")
            return jsonify({"error": "No frame data provided"}), 400
            
        logger.info("Received frame for processing")
            
        try:
            # Decode base64 frame
            frame_bytes = base64.b64decode(frame_data.split(',')[1])
            nparr = np.frombuffer(frame_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if frame is None:
                logger.error("Invalid image data")
                return jsonify({"error": "Invalid image data"}), 400
                
            # Detect violence with improved detector
            is_violence, score, violence_type, bounding_box, severity = detector.detect_violence(frame)
            
            logger.info(f"Detection result: is_violence={is_violence}, score={score}, type={violence_type}, severity={severity}")
            
            # Return expanded response with bounding box and severity
            return jsonify({
                "is_anomaly": bool(is_violence),
                "confidence": float(score),
                "type": violence_type,
                "bounding_box": bounding_box,
                "severity_level": severity,
                "event_type": "violence" if is_violence else "normal"
            })
        except Exception as e:
            logger.error(f"Error processing frame: {str(e)}")
            return jsonify({"error": f"Error processing frame: {str(e)}"}), 500
            
    except Exception as e:
        logger.error(f"Error in detect_anomaly route: {str(e)}")
        return jsonify({"error": str(e)}), 500

@main.route('/test-video', methods=['GET'])
def test_video():
    try:
        # Path to test video file
        video_path = os.path.join('resources', 'violence.mp4')
        
        if not os.path.exists(video_path):
            logger.error(f"Test video not found at {video_path}")
            return jsonify({"error": f"Test video not found at {video_path}"}), 404
            
        logger.info(f"Processing test video from {video_path}")
        
        # Check if this is a deterministic test
        use_deterministic = request.args.get('deterministic', 'false').lower() == 'true'
        
        if use_deterministic:
            # Create a deterministic test pattern - violence in middle frames
            results = []
            total_frames = 80
            
            for i in range(0, total_frames, 8):
                # Violence occurs in the middle of the video (frames 32-56)
                is_violence = 32 <= i <= 56
                
                # Create bounding box for test - center of frame
                bounding_box = [100, 100, 300, 300] if is_violence else None
                
                results.append({
                    "frame": i,
                    "is_anomaly": is_violence,
                    "confidence": 0.85 if is_violence else 0.0,
                    "type": "fighting" if is_violence else "unknown",
                    "bounding_box": bounding_box,
                    "severity_level": "high" if is_violence else "low",
                    "event_type": "violence" if is_violence else "normal"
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
            logger.error("Could not open test video")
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
                is_violence, score, violence_type, bounding_box, severity = detector.detect_violence(frame)
                results.append({
                    "frame": frame_count,
                    "is_anomaly": bool(is_violence),
                    "confidence": float(score),
                    "type": violence_type,
                    "bounding_box": bounding_box,
                    "severity_level": severity,
                    "event_type": "violence" if is_violence else "normal"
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
        logger.error(f"Error in test video: {str(e)}")
        return jsonify({"error": str(e)}), 500
