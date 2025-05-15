from flask import Blueprint, request, jsonify
from app.services.violence_detector import ViolenceDetector
import cv2
import numpy as np
import base64
import os
import logging
import io

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ML_Service')

main = Blueprint('main', __name__)
detector = ViolenceDetector()

@main.route('/health', methods=['GET'])
def health_check():
    logger.info("Health check endpoint called")
    # Return supported anomaly types in health check
    return jsonify({
        "status": "healthy", 
        "model_info": "MoViNet A2",
        "supported_anomaly_types": detector.get_supported_anomaly_types()
    })

@main.route('/detect', methods=['POST'])
def detect_anomaly():
    try:
        # Get frame data from request
        data = request.json
        frame_data = data.get('frame')
        camera_id = data.get('camera_id', 'default')
        
        if not frame_data:
            logger.error("No frame data provided")
            return jsonify({"error": "No frame data provided"}), 400
            
        logger.info(f"Received frame for processing from camera {camera_id}")
            
        try:
            # Decode base64 frame
            frame_bytes = base64.b64decode(frame_data.split(',')[1])
            nparr = np.frombuffer(frame_bytes, np.uint8)
            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if frame is None:
                logger.error("Invalid image data")
                return jsonify({"error": "Invalid image data"}), 400
                
            # Detect violence with camera-specific detector
            is_violence, score, violence_type, bounding_box, severity = detector.detect_violence(frame, camera_id)
            
            logger.info(f"Detection result for camera {camera_id}: is_violence={is_violence}, score={score}, type={violence_type}, severity={severity}")
            
            # Return expanded response with bounding box and severity
            return jsonify({
                "is_anomaly": bool(is_violence),
                "confidence": float(score),
                "type": violence_type,
                "bounding_box": bounding_box,
                "severity_level": severity,
                "event_type": detector.event_type_mapping.get(violence_type, "normal") if is_violence else "normal"
            })
        except Exception as e:
            logger.error(f"Error processing frame: {str(e)}")
            return jsonify({"error": f"Error processing frame: {str(e)}"}), 500
            
    except Exception as e:
        logger.error(f"Error in detect_anomaly route: {str(e)}")
        return jsonify({"error": str(e)}), 500

@main.route('/detect-batch', methods=['POST'])
def detect_batch_anomaly():
    try:
        # Get batch frame data from request
        data = request.json
        batch_frames = data.get('frames')
        camera_id = data.get('camera_id', 'default')
        
        if not batch_frames or not isinstance(batch_frames, list):
            logger.error("No valid frame batch provided")
            return jsonify({"error": "No valid frame batch provided"}), 400
            
        logger.info(f"Received batch of {len(batch_frames)} frames for processing from camera {camera_id}")
        
        if len(batch_frames) != 16:
            logger.warning(f"Expected 16 frames, but received {len(batch_frames)}. Performance may be affected.")
            
        try:
            # Decode all frames in the batch
            frames = []
            for frame_data in batch_frames:
                frame_bytes = base64.b64decode(frame_data.split(',')[1])
                nparr = np.frombuffer(frame_bytes, np.uint8)
                frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                
                if frame is None:
                    logger.error("Invalid image data in batch")
                    return jsonify({"error": "Invalid image data in batch"}), 400
                    
                frames.append(frame)
                
            # Process the batch with MoviNet
            is_anomaly, score, anomaly_type, bounding_box, severity, event_type = detector.process_frame_batch(frames, camera_id)
            
            logger.info(f"Batch detection result for camera {camera_id}: is_anomaly={is_anomaly}, score={score}, type={anomaly_type}, severity={severity}, event={event_type}")
            
            # Return expanded response with all details
            return jsonify({
                "is_anomaly": bool(is_anomaly),
                "confidence": float(score),
                "type": anomaly_type,
                "bounding_box": bounding_box,
                "severity_level": severity,
                "event_type": event_type
            })
        except Exception as e:
            logger.error(f"Error processing frame batch: {str(e)}")
            return jsonify({"error": f"Error processing frame batch: {str(e)}"}), 500
            
    except Exception as e:
        logger.error(f"Error in detect_batch_anomaly route: {str(e)}")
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
        frames_buffer = []
        
        # Use a specific camera_id for the test video
        test_camera_id = "test_video"
        
        # Clear any existing test camera buffer
        detector.clear_camera_buffer(test_camera_id)
        
        # Process frames
        while frame_count < 100:
            ret, frame = cap.read()
            if not ret:
                break
                
            # Collect frames for batch processing
            frames_buffer.append(frame)
            
            # When we have 16 frames, process the batch
            if len(frames_buffer) == 16:
                is_anomaly, score, anomaly_type, bounding_box, severity, event_type = detector.process_frame_batch(frames_buffer, test_camera_id)
                results.append({
                    "frame_start": frame_count - 15,
                    "frame_end": frame_count,
                    "is_anomaly": bool(is_anomaly),
                    "confidence": float(score),
                    "type": anomaly_type,
                    "bounding_box": bounding_box,
                    "severity_level": severity,
                    "event_type": event_type
                })
                
                # Clear buffer but keep last 8 frames for overlap
                frames_buffer = frames_buffer[8:]
                
                # If we detect high confidence anomaly, stop processing
                if is_anomaly and score > 0.7:
                    break
                    
            frame_count += 1
            
        cap.release()
        
        # Return the results
        return jsonify({
            "video_path": video_path,
            "frames_processed": frame_count,
            "results": results,
            "anomaly_detected": any(r["is_anomaly"] for r in results)
        })
        
    except Exception as e:
        logger.error(f"Error in test video: {str(e)}")
        return jsonify({"error": str(e)}), 500

@main.route('/supported-anomalies', methods=['GET'])
def supported_anomalies():
    """Return a list of all supported anomaly types with their severity levels and event types"""
    try:
        anomaly_types = detector.get_supported_anomaly_types()
        
        anomaly_info = []
        for anomaly_type in anomaly_types:
            severity = detector.severity_mapping.get(anomaly_type, 'medium')
            event_type = detector.event_type_mapping.get(anomaly_type, 'unusual_behavior')
            
            anomaly_info.append({
                'type': anomaly_type,
                'severity_level': severity,
                'event_type': event_type
            })
        
        return jsonify({
            'supported_anomalies': anomaly_info
        })
    except Exception as e:
        logger.error(f"Error getting supported anomalies: {str(e)}")
        return jsonify({"error": str(e)}), 500

@main.route('/threshold', methods=['GET', 'POST'])
def manage_threshold():
    """Get or update the anomaly detection threshold"""
    if request.method == 'GET':
        return jsonify({'threshold': detector.threshold})
    
    if request.method == 'POST':
        try:
            data = request.json
            new_threshold = data.get('threshold')
            
            if new_threshold is None:
                return jsonify({"error": "No threshold provided"}), 400
                
            if not isinstance(new_threshold, (int, float)) or not (0 <= new_threshold <= 1):
                return jsonify({"error": "Threshold must be a number between 0 and 1"}), 400
                
            success = detector.set_threshold(new_threshold)
            
            if success:
                return jsonify({
                    'message': f'Threshold updated to {new_threshold}',
                    'threshold': new_threshold
                })
            else:
                return jsonify({"error": "Failed to update threshold"}), 500
                
        except Exception as e:
            logger.error(f"Error updating threshold: {str(e)}")
        return jsonify({"error": str(e)}), 500
