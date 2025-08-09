#!/usr/bin/env python3
"""
Quick Fix Test for MoviNet Violence Detector
Tests with lower thresholds to see if detection improves
"""

import cv2
import numpy as np
import time
import logging
import sys
import os

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('QuickFixTest')

# Add the app/services directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app', 'services'))

def test_with_lower_thresholds():
    """Test detector with much lower thresholds"""
    logger.info("🚀 Testing MoviNet with lower thresholds")
    
    # Set very low threshold for testing
    os.environ['CONFIDENCE_THRESHOLD'] = '0.05'  # 5% threshold
    os.environ['DETECTION_INTERVAL'] = '1.0'
    os.environ['MAX_FRAME_RATE'] = '8.0'
    
    try:
        from movinet_violence_detector import MoviNetViolenceDetector
        detector = MoviNetViolenceDetector()
        
        # Wait for model to load
        wait_time = 0
        while not detector.model_loaded and wait_time < 60:
            time.sleep(1)
            wait_time += 1
        
        if not detector.model_loaded:
            logger.error("❌ Model failed to load")
            return
        
        logger.info("✅ Model loaded successfully")
        
        # Test videos
        test_videos = {
            'violence': '../public/violence.mp4',
            'violence1': '../public/violence1.mp4',
            'nonViolence': '../public/nonViolence.mp4',
            'unbelieve': '../public/unbelieve.mp4'
        }
        
        for video_name, video_path in test_videos.items():
            if not os.path.exists(video_path):
                logger.warning(f"❌ Video not found: {video_path}")
                continue
            
            logger.info(f"\n🎬 Testing {video_name} with 5% threshold...")
            
            # Extract frames
            cap = cv2.VideoCapture(video_path)
            frames = []
            for _ in range(50):
                ret, frame = cap.read()
                if not ret:
                    break
                frame = cv2.resize(frame, (640, 480))
                frames.append(frame)
            cap.release()
            
            if not frames:
                logger.error(f"❌ No frames extracted from {video_name}")
                continue
            
            # Process in batches
            batch_size = 16
            violence_detections = 0
            total_batches = 0
            
            for i in range(0, len(frames), batch_size):
                batch_frames = frames[i:i+batch_size]
                
                if len(batch_frames) < 16:
                    while len(batch_frames) < 16:
                        batch_frames.append(batch_frames[-1])
                
                result = detector.process_frame_batch(batch_frames, camera_id=f"test_{video_name}")
                total_batches += 1
                
                if result['is_violence']:
                    violence_detections += 1
                    logger.info(f"🔥 Violence detected in batch {total_batches}: "
                              f"confidence={result['confidence']:.3f}, type={result['type']}")
                else:
                    logger.info(f"✅ No violence in batch {total_batches}: "
                              f"confidence={result['confidence']:.3f}, type={result['type']}")
            
            violence_ratio = violence_detections / total_batches if total_batches > 0 else 0
            logger.info(f"📊 {video_name}: {violence_detections}/{total_batches} batches detected violence ({violence_ratio:.1%})")
        
        logger.info("\n✅ Quick fix test completed!")
        
    except Exception as e:
        logger.error(f"❌ Error in quick fix test: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_with_lower_thresholds() 