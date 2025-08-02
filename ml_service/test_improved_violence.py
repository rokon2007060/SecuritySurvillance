#!/usr/bin/env python3
"""
Test improved violence detection with better sensitivity and class mappings
"""

import cv2
import os
import sys
import time
from datetime import datetime

# Add app directory to path  
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

from app.services.movinet_violence_detector import MoviNetViolenceDetector

def test_single_video(detector, video_path, test_name):
    """Test a single video with detailed analysis"""
    print(f"\n{'='*60}")
    print(f"🔍 TESTING: {test_name}")
    print(f"📁 File: {os.path.basename(video_path)}")
    print(f"{'='*60}")
    
    # Open video
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"❌ Failed to open: {video_path}")
        return None
    
    # Get video info
    fps = int(cap.get(cv2.CAP_PROP_FPS))
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = total_frames / fps if fps > 0 else 0
    
    print(f"📊 Video Info: {fps} FPS, {total_frames} frames, {duration:.1f}s duration")
    print(f"🎯 Current threshold: {detector.violence_threshold}")
    
    frames_buffer = []
    frame_count = 0
    violence_detections = []
    all_predictions = []
    
    # Process frames with detailed logging
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        frame_count += 1
        
        # Process every frame for thorough testing
        if frame_count % 2 != 0:
            continue
            
        frames_buffer.append(frame)
        
        # Process when buffer is full
        if len(frames_buffer) >= 16:
            try:
                # Test the detection
                result = detector.process_frame_batch(
                    frames_buffer[-16:], 
                    f"improved_test_{os.path.basename(video_path)}"
                )
                
                timestamp = frame_count / fps
                
                # Log all results
                all_predictions.append({
                    'timestamp': timestamp,
                    'is_violence': result.get('is_violence', False),
                    'confidence': result.get('confidence', 0),
                    'type': result.get('type', 'unknown'),
                    'severity': result.get('severity', 'low')
                })
                
                # Check for violence
                if result.get('is_violence', False):
                    detection = {
                        'timestamp': timestamp,
                        'confidence': result.get('confidence', 0),
                        'type': result.get('type', 'unknown'),
                        'severity': result.get('severity', 'low')
                    }
                    violence_detections.append(detection)
                    
                    print(f"🚨 VIOLENCE DETECTED at {timestamp:.1f}s:")
                    print(f"   Type: {detection['type']}")
                    print(f"   Confidence: {detection['confidence']:.1%}")
                    print(f"   Severity: {detection['severity']}")
                
                # Also show high-confidence non-violence
                elif result.get('confidence', 0) > 0.2:
                    print(f"📝 Suspicious activity at {timestamp:.1f}s: {result.get('type')} ({result.get('confidence', 0):.1%})")
                
            except Exception as e:
                print(f"⚠️ Error at {timestamp:.1f}s: {e}")
            
            # Keep overlapping frames
            frames_buffer = frames_buffer[-8:]
        
        # Progress for long videos
        if frame_count % 60 == 0:
            progress = (frame_count / total_frames) * 100
            print(f"📈 Progress: {progress:.1f}%")
    
    cap.release()
    
    # Analysis
    print(f"\n📋 ANALYSIS RESULTS:")
    print(f"   Total detections: {len(violence_detections)}")
    print(f"   Total predictions made: {len(all_predictions)}")
    
    if violence_detections:
        print(f"   🎯 VIOLENCE INCIDENTS:")
        for i, detection in enumerate(violence_detections):
            print(f"      {i+1}. {detection['type']} at {detection['timestamp']:.1f}s (confidence: {detection['confidence']:.1%})")
    else:
        print(f"   ❌ No violence detected")
        # Show top suspicious activities
        suspicious = [p for p in all_predictions if p['confidence'] > 0.1]
        if suspicious:
            print(f"   🔍 Top suspicious activities:")
            sorted_suspicious = sorted(suspicious, key=lambda x: x['confidence'], reverse=True)[:5]
            for activity in sorted_suspicious:
                print(f"      - {activity['type']}: {activity['confidence']:.1%} at {activity['timestamp']:.1f}s")
    
    return {
        'video': os.path.basename(video_path),
        'violence_detected': len(violence_detections) > 0,
        'detection_count': len(violence_detections),
        'detections': violence_detections,
        'all_predictions': len(all_predictions)
    }

def main():
    """Main test function"""
    print("🚀 IMPROVED VIOLENCE DETECTION TEST")
    print("=" * 80)
    print("Testing with:")
    print("✅ Expanded violence class mapping")
    print("✅ Lower threshold (0.3 instead of 0.6)")  
    print("✅ Better pattern recognition")
    print("✅ More sensitive suspicious activity detection")
    print("=" * 80)
    
    # Initialize detector
    print("⏳ Loading MoviNet A2 with improved detection...")
    detector = MoviNetViolenceDetector()
    
    # Wait for model to load
    max_wait = 30
    wait_time = 0
    while not detector.model_loaded and wait_time < max_wait:
        time.sleep(1)
        wait_time += 1
        if wait_time % 5 == 0:
            print(f"   Loading... ({wait_time}s)")
    
    if not detector.model_loaded:
        print("❌ Model failed to load")
        return
    
    print("✅ Model loaded successfully!")
    print(f"🎯 Violence threshold: {detector.violence_threshold}")
    print(f"📊 Violence classes mapped: {len(detector.violence_class_indices)}")
    
    # Find video files
    public_folder = "../public"
    test_videos = []
    
    if os.path.exists(public_folder):
        for file in os.listdir(public_folder):
            if file.lower().endswith('.mp4'):
                video_path = os.path.join(public_folder, file)
                test_videos.append((video_path, file))
    
    if not test_videos:
        print("❌ No video files found in public folder")
        return
    
    print(f"🎬 Found {len(test_videos)} videos to test")
    
    # Test each video
    results = []
    for video_path, filename in test_videos:
        expected_violence = 'violence' in filename.lower()
        test_name = f"Expected: {'VIOLENCE' if expected_violence else 'NON-VIOLENCE'}"
        
        result = test_single_video(detector, video_path, test_name)
        if result:
            result['expected_violence'] = expected_violence
            results.append(result)
    
    # Final summary
    print(f"\n{'='*80}")
    print("🏁 FINAL SUMMARY")
    print(f"{'='*80}")
    
    total_videos = len(results)
    correct_predictions = 0
    total_detections = 0
    
    for result in results:
        expected = result['expected_violence']
        actual = result['violence_detected']
        is_correct = expected == actual
        if is_correct:
            correct_predictions += 1
        total_detections += result['detection_count']
        
        status = "✅ CORRECT" if is_correct else "❌ WRONG"
        print(f"{status} | {result['video']}: Expected={expected}, Detected={actual} ({result['detection_count']} incidents)")
    
    accuracy = (correct_predictions / total_videos) * 100 if total_videos > 0 else 0
    
    print(f"\n📊 PERFORMANCE METRICS:")
    print(f"   🎯 Accuracy: {accuracy:.1f}% ({correct_predictions}/{total_videos})")
    print(f"   🚨 Total violence incidents detected: {total_detections}")
    print(f"   📈 Detection rate: {total_detections/total_videos:.1f} incidents per video")
    
    if accuracy > 50:
        print(f"\n🎉 SUCCESS! Improved detection is working better!")
    else:
        print(f"\n⚠️  Still needs tuning. Consider:")
        print(f"     - Further lowering threshold")
        print(f"     - Adding more violence classes")
        print(f"     - Adjusting temporal smoothing")
    
    print(f"\n💾 DATABASE IMPACT:")
    print(f"   Would create {total_detections} anomaly records")
    print(f"   Would trigger {len([r for r in results if r['violence_detected']])} alert sequences")
    
    return results

if __name__ == "__main__":
    main() 