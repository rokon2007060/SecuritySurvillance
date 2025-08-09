#!/usr/bin/env python3
"""
Test Refined MoviNet Violence Detector
Tests the detector with refined violent indices using videos from public folder
Labels videos as violent if violence ratio > 15%
"""

import cv2
import numpy as np
import time
import logging
import sys
import os
import json

# Configure logging
logging.basicConfig(
    level=logging.INFO, 
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("refined_detector_test.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger('RefinedDetectorTest')

# Add the app/services directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app', 'services'))

class RefinedDetectorTest:
    def __init__(self):
        self.detector = None
        self.test_results = {}
        
        # Test videos from public folder
        self.test_videos = {
            'violence': '../public/violence.mp4',
            'violence1': '../public/violence1.mp4', 
            'nonViolence': '../public/nonViolence.mp4',
            # 'unbelieve': '../public/unbelieve.mp4'
        }
        
        # Test different thresholds
        self.thresholds = [0.5]
    
    def setup_environment(self):
        """Setup test environment"""
        logger.info("Setting up test environment...")
        
        # Set environment variables for testing
        os.environ['CONFIDENCE_THRESHOLD'] = '0.3'  # Start with 30% threshold
        os.environ['DETECTION_INTERVAL'] = '1.0'
        os.environ['MAX_FRAME_RATE'] = '8.0'
        os.environ['BACKEND_URL'] = 'http://localhost:5000'
        
        logger.info("Environment variables set")
    
    def initialize_detector(self):
        """Initialize the refined MoviNet violence detector"""
        try:
            logger.info("Initializing refined MoviNet violence detector...")
            
            from movinet_violence_detector import MoviNetViolenceDetector
            self.detector = MoviNetViolenceDetector()
            
            # Wait for model to load
            max_wait = 60  # 60 seconds max wait
            wait_time = 0
            while not self.detector.model_loaded and wait_time < max_wait:
                time.sleep(1)
                wait_time += 1
                logger.info(f"Waiting for model to load... ({wait_time}/{max_wait})")
            
            if self.detector.model_loaded:
                logger.info("✅ Refined detector initialized successfully")
                logger.info(f"Model loaded: {self.detector.model_loaded}")
                logger.info(f"Is fallback: {getattr(self.detector, 'is_fallback', False)}")
                logger.info(f"Violent indices count: {len(self.detector.violent_indices)}")
                return True
            else:
                logger.error("❌ Model failed to load within timeout")
                return False
                
        except Exception as e:
            logger.error(f"❌ Failed to initialize detector: {e}")
            import traceback
            traceback.print_exc()
            return False
    
    def extract_frames_from_video(self, video_path, max_frames=50):
        """Extract frames from video for testing"""
        try:
            cap = cv2.VideoCapture(video_path)
            if not cap.isOpened():
                logger.error(f"❌ Could not open video: {video_path}")
                return []
            
            frames = []
            frame_count = 0
            
            while len(frames) < max_frames:
                ret, frame = cap.read()
                if not ret:
                    break
                
                # Resize frame for consistency
                frame = cv2.resize(frame, (640, 480))
                frames.append(frame)
                frame_count += 1
            
            cap.release()
            logger.info(f"✅ Extracted {len(frames)} frames from {video_path}")
            return frames
            
        except Exception as e:
            logger.error(f"❌ Error extracting frames from {video_path}: {e}")
            return []
    
    def test_video_with_threshold(self, video_name, video_path, threshold):
        """Test violence detection on a specific video with given threshold"""
        logger.info(f"\n🎬 Testing {video_name} with threshold {threshold}")
        
        try:
            # Set threshold
            self.detector.set_threshold(threshold)
            
            # Extract frames
            frames = self.extract_frames_from_video(video_path, max_frames=50)
            if not frames:
                logger.error(f"❌ No frames extracted from {video_name}")
                return {}
            
            # Process frames in batches
            batch_size = 16  # MoviNet requires 16 frames
            violence_detections = []
            confidence_scores = []
            detection_types = []
            detected_classes = []
            
            for i in range(0, len(frames), batch_size):
                batch_frames = frames[i:i+batch_size]
                
                if len(batch_frames) < 16:
                    # Pad with last frame if needed
                    while len(batch_frames) < 16:
                        batch_frames.append(batch_frames[-1])
                
                # Process batch
                result = self.detector.process_frame_batch(batch_frames, camera_id=f"test_{video_name}")
                
                if result['is_violence']:
                    violence_detections.append(True)
                    confidence_scores.append(result['confidence'])
                    detection_types.append(result['type'])
                    detected_classes.append(result.get('detected_class', 'unknown'))
                    logger.info(f"🔥 Violence detected in batch {i//batch_size + 1}: "
                              f"confidence={result['confidence']:.3f}, type={result['type']}")
                else:
                    violence_detections.append(False)
                    confidence_scores.append(result['confidence'])
                    detection_types.append(result['type'])
                    detected_classes.append(result.get('detected_class', 'normal'))
                    logger.info(f"✅ No violence in batch {i//batch_size + 1}: "
                              f"confidence={result['confidence']:.3f}, type={result['type']}")
            
            # Analyze results
            total_batches = len(violence_detections)
            violence_batches = sum(violence_detections)
            violence_ratio = violence_batches / total_batches if total_batches > 0 else 0
            avg_confidence = np.mean(confidence_scores) if confidence_scores else 0
            max_confidence = max(confidence_scores) if confidence_scores else 0
            
            # ====== NEW VIOLENCE LABELING ====== #
            # Label video as violent if violence ratio exceeds 15%
            video_label = "VIOLENT" if violence_ratio > 0.15 else "NON-VIOLENT"
            logger.info(f"📊 Video classification: {video_label} "
                      f"(Violence ratio: {violence_ratio:.1%}, Threshold: {threshold})")
            # =================================== #
            
            return {
                'total_batches': total_batches,
                'violence_batches': violence_batches,
                'violence_ratio': violence_ratio,
                'avg_confidence': avg_confidence,
                'max_confidence': max_confidence,
                'confidence_scores': confidence_scores,
                'detection_types': detection_types,
                'detected_classes': detected_classes,
                'video_label': video_label  # Added video classification label
            }
            
        except Exception as e:
            logger.error(f"❌ Error testing {video_name}: {e}")
            import traceback
            traceback.print_exc()
            return {}
    
    def test_all_videos(self):
        """Test all videos with different thresholds"""
        logger.info("\n" + "="*80)
        logger.info("TESTING REFINED DETECTOR WITH ALL VIDEOS")
        logger.info("="*80)
        
        all_results = {}
        
        for video_name, video_path in self.test_videos.items():
            if not os.path.exists(video_path):
                logger.warning(f"❌ Video not found: {video_path}")
                continue
            
            logger.info(f"\n{'='*60}")
            logger.info(f"Testing {video_name}")
            logger.info(f"{'='*60}")
            
            video_results = {}
            
            for threshold in self.thresholds:
                logger.info(f"\n--- Testing with threshold: {threshold} ---")
                result = self.test_video_with_threshold(video_name, video_path, threshold)
                
                if result:
                    video_results[threshold] = result
                    
                    # Log summary for this threshold
                    violence_ratio = result['violence_ratio']
                    video_label = result['video_label']
                    max_conf = result['max_confidence']
                    avg_conf = result['avg_confidence']
                    
                    logger.info(f"📊 Results for threshold {threshold}:")
                    logger.info(f"   Video classification: {video_label}")
                    logger.info(f"   Violence ratio: {violence_ratio:.1%}")
                    logger.info(f"   Max confidence: {max_conf:.3f}")
                    logger.info(f"   Avg confidence: {avg_conf:.3f}")
                    
                    if violence_ratio > 0:
                        logger.info(f"   🔥 Violence detected in {result['violence_batches']}/{result['total_batches']} batches")
                        unique_types = set(result['detection_types'])
                        logger.info(f"   Detection types: {unique_types}")
            
            all_results[video_name] = video_results
        
        return all_results
    
    def generate_summary_report(self, all_results):
        """Generate comprehensive summary report"""
        logger.info("\n" + "="*80)
        logger.info("📋 REFINED DETECTOR TEST SUMMARY")
        logger.info("="*80)
        
        # Overall assessment
        logger.info("\n🎯 OVERALL ASSESSMENT:")
        
        # Check if model is working
        model_working = self.detector.model_loaded and not getattr(self.detector, 'is_fallback', False)
        logger.info(f"✅ Model Status: {'Working' if model_working else 'Fallback/Error'}")
        logger.info(f"✅ Violent Indices: {len(self.detector.violent_indices)} indices configured")
        
        # Analyze results for each video
        logger.info("\n📊 VIDEO ANALYSIS RESULTS:")
        
        for video_name, threshold_results in all_results.items():
            logger.info(f"\n{video_name.upper()}:")
            
            # Find best threshold for this video
            best_threshold = None
            best_violence_ratio = 0
            best_max_confidence = 0
            best_video_label = "NON-VIOLENT"
            
            for threshold, results in threshold_results.items():
                violence_ratio = results['violence_ratio']
                max_conf = results['max_confidence']
                video_label = results['video_label']
                
                if violence_ratio > best_violence_ratio:
                    best_violence_ratio = violence_ratio
                    best_threshold = threshold
                    best_max_confidence = max_conf
                    best_video_label = video_label
            
            if best_threshold is not None:
                logger.info(f"   Best threshold: {best_threshold}")
                logger.info(f"   Video classification: {best_video_label}")
                logger.info(f"   Best violence ratio: {best_violence_ratio:.1%}")
                logger.info(f"   Best max confidence: {best_max_confidence:.3f}")
            else:
                logger.info(f"   No violence detected across all thresholds")
            
            # Show results for all thresholds
            for threshold, results in threshold_results.items():
                violence_ratio = results['violence_ratio']
                max_conf = results['max_confidence']
                video_label = results['video_label']
                logger.info(f"   Threshold {threshold}: classification={video_label}, "
                          f"violence_ratio={violence_ratio:.1%}, max_conf={max_conf:.3f}")
        
        # Performance analysis
        logger.info("\n⚡ PERFORMANCE ANALYSIS:")
        
        # Test processing speed
        test_frames = [np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8) for _ in range(16)]
        start_time = time.time()
        result = self.detector.process_frame_batch(test_frames, camera_id="perf_test")
        processing_time = time.time() - start_time
        
        logger.info(f"Processing speed: {processing_time:.3f} seconds per batch")
        logger.info(f"FPS equivalent: {16/processing_time:.1f} frames per second")
        
        # Recommendations
        logger.info("\n💡 RECOMMENDATIONS:")
        
        # Analyze detection patterns
        max_confidences = []
        for video_results in all_results.values():
            for threshold_results in video_results.values():
                max_confidences.append(threshold_results['max_confidence'])
        
        if max_confidences:
            max_overall = max(max_confidences)
            logger.info(f"Maximum confidence across all tests: {max_overall:.3f}")
            
            if max_overall > 0.1:
                logger.info("✅ Refined detector is detecting violent activities!")
                logger.info("✅ The violent indices are working correctly")
            else:
                logger.info("⚠️  Still very low confidence scores")
                logger.info("   - Consider adjusting violent indices")
                logger.info("   - Check video content quality")
        
        # Video content analysis
        logger.info(f"\n🎬 VIDEO CONTENT ANALYSIS:")
        for video_name, video_path in self.test_videos.items():
            if os.path.exists(video_path):
                file_size = os.path.getsize(video_path) / (1024 * 1024)  # MB
                logger.info(f"   {video_name}: {file_size:.1f} MB")
                
                # Check if video contains violence based on filename
                expected_violence = 'violence' in video_name.lower()
                logger.info(f"     Expected violence: {expected_violence}")
                
                if video_name in all_results:
                    # Get final classification from the default threshold (0.3)
                    default_threshold = 0.3
                    if default_threshold in all_results[video_name]:
                        video_label = all_results[video_name][default_threshold]['video_label']
                        max_conf = all_results[video_name][default_threshold]['max_confidence']
                        logger.info(f"     Classification: {video_label}")
                        logger.info(f"     Maximum confidence: {max_conf:.3f}")
        
        logger.info("\n" + "="*80)
        logger.info("REFINED DETECTOR TEST COMPLETE")
        logger.info("="*80)
    
    def run_comprehensive_test(self):
        """Run comprehensive test suite"""
        logger.info("🚀 Starting refined MoviNet violence detector test")
        
        # Step 1: Setup
        self.setup_environment()
        
        # Step 2: Initialize detector
        if not self.initialize_detector():
            logger.error("❌ Failed to initialize detector")
            return False
        
        # Step 3: Test all videos
        all_results = self.test_all_videos()
        
        # Step 4: Generate summary
        self.generate_summary_report(all_results)
        
        return True

def main():
    """Main test execution"""
    test = RefinedDetectorTest()
    test.run_comprehensive_test()

if __name__ == "__main__":
    main()