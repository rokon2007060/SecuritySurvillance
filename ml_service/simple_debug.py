#!/usr/bin/env python3
"""
Simple debug script to test violence detection
"""

import cv2
import os
import sys
import numpy as np

# Add app directory to path  
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

from app.services.movinet_violence_detector import MoviNetViolenceDetector

def simple_test():
    print("🔧 SIMPLE DEBUG TEST")
    print("=" * 50)
    
    # Initialize detector
    print("⏳ Loading detector...")
    detector = MoviNetViolenceDetector()
    
    # Wait for model
    import time
    wait = 0
    while not detector.model_loaded and wait < 30:
        time.sleep(1)
        wait += 1
        if wait % 5 == 0:
            print(f"   Loading... {wait}s")
    
    if not detector.model_loaded:
        print("❌ Model failed to load")
        return
    
    print("✅ Model loaded!")
    print(f"🎯 Current threshold: {detector.violence_threshold}")
    
    # Test with violence1.mp4 (shortest video)
    video_path = "../public/violence1.mp4"
    print(f"\n🎬 Testing: {video_path}")
    
    if not os.path.exists(video_path):
        print(f"❌ Video not found: {video_path}")
        return
    
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"❌ Failed to open video")
        return
    
    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    print(f"📊 Video: {fps} FPS, {total_frames} frames")
    
    # Collect exactly 16 frames from middle of video
    frames = []
    middle_start = total_frames // 2
    
    # Seek to middle
    cap.set(cv2.CAP_PROP_POS_FRAMES, middle_start)
    
    for i in range(16):
        ret, frame = cap.read()
        if not ret:
            print(f"❌ Failed to read frame {i}")
            break
        frames.append(frame)
    
    cap.release()
    
    if len(frames) < 16:
        print(f"❌ Only got {len(frames)} frames, need 16")
        return
    
    print(f"✅ Collected {len(frames)} frames")
    
    # Test detection
    print("\n🔍 Running detection...")
    try:
        result = detector.process_frame_batch(frames, "test_camera")
        print(f"📊 RESULT: {result}")
        
        if result['is_violence']:
            print("🚨 VIOLENCE DETECTED!")
        else:
            print("✅ No violence detected")
            
    except Exception as e:
        print(f"❌ Detection failed: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    simple_test() 