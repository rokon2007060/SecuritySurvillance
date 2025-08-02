#!/usr/bin/env python3
"""
Debug script to understand what Kinetics-600 classes the model is actually predicting
"""

import cv2
import os
import sys
import time
import requests
import tensorflow as tf
from datetime import datetime

# Add app directory to path  
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

from app.services.movinet_violence_detector import MoviNetViolenceDetector

# Kinetics-600 class names (partial list of commonly predicted classes)
KINETICS_600_CLASSES = {
    # Common classes that appear in our results
    389: "reading book",
    427: "washing dishes", 
    316: "playing keyboard",
    82: "clapping",
    81: "cheerleading", 
    16: "applauding",
    552: "writing",
    313: "playing piano",
    149: "eating burger",
    20: "arm wrestling",
    
    # Violence-related classes
    145: "punching person (boxing)",
    147: "punching person (not boxing)", 
    189: "slapping",
    233: "wrestling",
    234: "arm wrestling",
    67: "boxing",
    68: "shadow boxing",
    244: "kickboxing",
    240: "karate",
    417: "sword fighting",
    
    # Classes we've been seeing
    410: "sharpening pencil",
    452: "washing hands",
    515: "using computer",
    512: "using remote control",
    569: "yarn spinning",
    511: "using computer",
    66: "brushing teeth",
    599: "zumba",
    105: "eating cake",
    328: "playing guitar",
    71: "cleaning floor",
    291: "sweeping floor",
    195: "hitting baseball",
    196: "hitting tennis ball with racquet",
    298: "opening bottle",
    448: "playing american football",
}

def debug_video_predictions(detector, video_path, max_frames=5):
    """Debug what the model actually predicts for a video"""
    print(f"\n🔍 DEBUGGING: {os.path.basename(video_path)}")
    print("=" * 60)
    
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"❌ Failed to open: {video_path}")
        return
    
    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    
    print(f"📊 Video: {fps} FPS, {total_frames} frames")
    
    frame_count = 0
    predictions_made = 0
    
    while cap.isOpened() and predictions_made < max_frames:
        ret, frame = cap.read()
        if not ret:
            break
        
        frame_count += 1
        
        # Process every 16th frame (roughly every 0.5 seconds)
        if frame_count % 16 == 0:
            # Add frame to buffer
            buffer_full = detector.add_frame_to_buffer(frame, "debug_camera")
            
            if buffer_full:
                print(f"\n🎬 Frame batch #{predictions_made + 1} (frames {frame_count-15}-{frame_count}):")
                
                # Get frames and run inference
                frames = list(detector.camera_frame_buffers["debug_camera"])
                
                try:
                    # Preprocess frames
                    video_tensor = detector.preprocess_frames(frames)
                    
                    # Run inference
                    predictions = detector.inference_fn(image=video_tensor)
                    logits = predictions['classifier_head']
                    probabilities = tf.nn.softmax(logits)
                    
                    # Get top 10 predictions
                    top_k = tf.nn.top_k(probabilities, k=10)
                    top_indices = top_k.indices[0].numpy()
                    top_scores = top_k.values[0].numpy()
                    
                    print("📈 TOP 10 PREDICTIONS:")
                    for i, (idx, score) in enumerate(zip(top_indices, top_scores)):
                        class_name = KINETICS_600_CLASSES.get(int(idx), f"unknown_class_{idx}")
                        is_violence = idx in detector.violence_class_indices
                        violence_indicator = "🔥 VIOLENCE" if is_violence else "✅ normal"
                        print(f"  {i+1:2}. Class {int(idx):3} ({score:.4f}) - {class_name} {violence_indicator}")
                    
                    predictions_made += 1
                    
                except Exception as e:
                    print(f"❌ Error in prediction: {e}")
    
    cap.release()
    detector.clear_camera_buffer("debug_camera")

def main():
    print("🔍 KINETICS-600 CLASS DEBUGGING")
    print("=" * 80)
    
    # Initialize detector
    print("⏳ Loading detector...")
    detector = MoviNetViolenceDetector()
    
    # Wait for model to load
    wait = 0
    while not detector.model_loaded and wait < 30:
        time.sleep(1)
        wait += 1
        if wait % 5 == 0:
            print(f"   Still loading... {wait}s")
    
    if not detector.model_loaded:
        print("❌ Model failed to load")
        return
    
    print("✅ Model loaded successfully!")
    
    # Debug videos
    videos = ["../public/violence.mp4", "../public/violence1.mp4", "../public/nonViolence.mp4"]
    
    for video_path in videos:
        if os.path.exists(video_path):
            debug_video_predictions(detector, video_path, max_frames=3)
        else:
            print(f"❌ Video not found: {video_path}")
    
    print("\n" + "=" * 80)
    print("🏁 DEBUGGING COMPLETE")
    print("\nThis should help us understand:")
    print("1. What classes the model actually predicts")
    print("2. Whether our violence class mapping is correct") 
    print("3. Why violence isn't being detected")

if __name__ == "__main__":
    main() 