#!/usr/bin/env python3
import cv2
import os
import sys
import time

sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))
from app.services.movinet_violence_detector import MoviNetViolenceDetector

def quick_test():
    print("🔥 QUICK ENHANCED DETECTION TEST")
    print("=" * 50)
    
    # Initialize detector
    detector = MoviNetViolenceDetector()
    
    # Wait for model
    wait = 0
    while not detector.model_loaded and wait < 15:
        time.sleep(1)
        wait += 1
        if wait % 3 == 0:
            print(f"   Loading... {wait}s")
    
    if not detector.model_loaded:
        print("❌ Model failed to load")
        return
    
    print(f"✅ Model loaded! Threshold: {detector.violence_threshold}")
    
    # Test with first violence video found
    video_file = None
    for f in os.listdir("../public"):
        if "violence" in f.lower() and f.endswith('.mp4'):
            video_file = f"../public/{f}"
            break
    
    if not video_file:
        print("❌ No violence video found")
        return
    
    print(f"�� Testing: {os.path.basename(video_file)}")
    
    cap = cv2.VideoCapture(video_file)
    frames = []
    frame_count = 0
    detections = 0
    
    # Process first 100 frames quickly
    while len(frames) < 50 and frame_count < 200:
        ret, frame = cap.read()
        if not ret:
            break
        frame_count += 1
        if frame_count % 4 == 0:  # Every 4th frame
            frames.append(frame)
    
    cap.release()
    
    if len(frames) < 16:
        print("❌ Not enough frames")
        return
    
    print(f"📊 Testing {len(frames)} frames...")
    
    # Test in batches of 16
    for i in range(0, len(frames) - 15, 8):
        batch = frames[i:i+16]
        result = detector.process_frame_batch(batch, "quick_test")
        
        timestamp = i * 0.25  # Approximate timestamp
        
        if result.get('is_violence', False):
            detections += 1
            print(f"🚨 VIOLENCE at {timestamp:.1f}s: {result.get('type')} ({result.get('confidence', 0):.1%})")
        elif result.get('confidence', 0) > 0.05:
            print(f"📝 Activity at {timestamp:.1f}s: {result.get('type')} ({result.get('confidence', 0):.1%})")
    
    print(f"\n🎯 RESULTS: {detections} violence detections out of {(len(frames)-15)//8} tests")
    
    if detections > 0:
        print("🎉 SUCCESS! Enhanced detection is working!")
    else:
        print("⚠️ Still no detections - may need further tuning")
    
    return detections > 0

if __name__ == "__main__":
    quick_test()
