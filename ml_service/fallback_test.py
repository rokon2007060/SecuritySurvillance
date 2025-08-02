#!/usr/bin/env python3
"""
Test enhanced detection logic with fallback model
"""
import cv2
import os
import sys
import time
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))
from app.services.movinet_violence_detector import MoviNetViolenceDetector

def force_fallback_test():
    print("🔧 ENHANCED LOGIC TEST (Fallback Model)")
    print("=" * 60)
    print("Testing improvements:")
    print("✅ Threshold: 0.6 → 0.1 (10x more sensitive)")
    print("✅ Temporal smoothing: 67% → 34% required")  
    print("✅ High confidence bypass: > 0.3")
    print("✅ Expanded suspicious classes")
    print("=" * 60)
    
    # Initialize detector
    detector = MoviNetViolenceDetector()
    
    # Force fallback model for testing
    detector._create_fallback_model()
    
    print(f"✅ Fallback model ready! Threshold: {detector.violence_threshold}")
    print(f"📊 Violence classes: {len(detector.violence_class_indices)}")
    print(f"🎯 Temporal threshold: {detector.temporal_violence_threshold}")
    
    # Create synthetic test frames (simulating movement/action)
    print("\n�� SYNTHETIC VIOLENCE SIMULATION")
    print("-" * 40)
    
    test_results = []
    
    # Test 1: High activity simulation
    frames = []
    for i in range(16):
        # Create frames with simulated motion/action
        frame = np.random.randint(50, 200, (480, 640, 3), dtype=np.uint8)
        # Add some "action" patterns
        if i % 2 == 0:
            frame[100:300, 200:400] = [255, 0, 0]  # Red activity zone
        frames.append(frame)
    
    print("🎬 Test 1: High Activity Frames")
    result1 = detector.process_frame_batch(frames, "synthetic_test_1")
    test_results.append(("High Activity", result1))
    
    print(f"   Result: {result1.get('is_violence', False)}")
    print(f"   Confidence: {result1.get('confidence', 0):.3f}")
    print(f"   Type: {result1.get('type', 'unknown')}")
    
    # Test 2: Repeated pattern (should trigger temporal)
    print("\n🎬 Test 2: Repeated Detection Pattern")
    for i in range(3):
        result = detector.process_frame_batch(frames, "synthetic_test_2")
        print(f"   Batch {i+1}: Violence={result.get('is_violence', False)}, Conf={result.get('confidence', 0):.3f}")
        test_results.append((f"Pattern {i+1}", result))
    
    # Test 3: Load real video if available
    video_file = None
    for f in os.listdir("../public"):
        if f.endswith('.mp4'):
            video_file = f"../public/{f}"
            break
    
    if video_file:
        print(f"\n🎬 Test 3: Real Video Sample - {os.path.basename(video_file)}")
        cap = cv2.VideoCapture(video_file)
        real_frames = []
        frame_count = 0
        
        # Get 16 frames from middle of video
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        start_frame = total_frames // 3  # Start from 1/3 into video
        cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)
        
        while len(real_frames) < 16:
            ret, frame = cap.read()
            if not ret:
                break
            real_frames.append(frame)
        
        cap.release()
        
        if len(real_frames) >= 16:
            result3 = detector.process_frame_batch(real_frames, "real_video_test")
            test_results.append(("Real Video", result3))
            
            print(f"   Result: {result3.get('is_violence', False)}")
            print(f"   Confidence: {result3.get('confidence', 0):.3f}")
            print(f"   Type: {result3.get('type', 'unknown')}")
        else:
            print("   ❌ Could not extract enough frames")
    
    # Summary
    print(f"\n{'='*60}")
    print("🎯 ENHANCED DETECTION SUMMARY")
    print(f"{'='*60}")
    
    violence_detected = sum(1 for _, result in test_results if result.get('is_violence', False))
    total_tests = len(test_results)
    
    print(f"📊 Tests Run: {total_tests}")
    print(f"🚨 Violence Detected: {violence_detected}")
    print(f"📈 Detection Rate: {violence_detected/total_tests*100:.1f}%")
    
    print(f"\n📋 DETAILED RESULTS:")
    for test_name, result in test_results:
        status = "🚨 VIOLENCE" if result.get('is_violence', False) else "✅ Normal"
        conf = result.get('confidence', 0)
        vtype = result.get('type', 'unknown')
        print(f"   {status} | {test_name}: {conf:.3f} confidence ({vtype})")
    
    # Test threshold sensitivity
    print(f"\n🔧 THRESHOLD SENSITIVITY TEST:")
    print(f"   Current threshold: {detector.violence_threshold}")
    
    # Simulate different confidence levels
    test_confidences = [0.05, 0.1, 0.15, 0.2, 0.3, 0.5]
    for conf in test_confidences:
        would_trigger = conf > detector.violence_threshold
        status = "🚨 TRIGGER" if would_trigger else "❌ No trigger"
        print(f"   {status} | Confidence {conf:.2f}")
    
    if violence_detected > 0:
        print(f"\n🎉 SUCCESS! Enhanced detection is more sensitive!")
        print(f"💾 Would create {violence_detected} database records")
        print(f"📧 Would trigger {violence_detected} alert notifications")
    else:
        print(f"\n⚠️ No violence detected in tests")
        print(f"🔧 Consider further threshold reduction or logic tuning")
    
    return violence_detected > 0

if __name__ == "__main__":
    force_fallback_test()
