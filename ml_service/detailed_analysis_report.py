#!/usr/bin/env python3
"""
Detailed Analysis Report for MoviNet Violence Detector
Tests the detector with different thresholds and provides comprehensive insights
"""

import cv2
import numpy as np
import time
import logging
import sys
import os
import json
from pathlib import Path
import traceback

# Configure logging
logging.basicConfig(
    level=logging.INFO, 
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("detailed_analysis.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger('DetailedAnalysis')

# Add the app/services directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app', 'services'))

class DetailedAnalysisReport:
    def __init__(self):
        self.detector = None
        self.analysis_results = {}
        
        # Test videos from public folder
        self.test_videos = {
            'violence': '../public/violence.mp4',
            'violence1': '../public/violence1.mp4', 
            'nonViolence': '../public/nonViolence.mp4',
            'unbelieve': '../public/unbelieve.mp4'
        }
        
        # Different thresholds to test
        self.thresholds = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
    
    def setup_environment(self):
        """Setup test environment"""
        logger.info("Setting up test environment...")
        
        # Set environment variables for testing
        os.environ['CONFIDENCE_THRESHOLD'] = '0.65'
        os.environ['DETECTION_INTERVAL'] = '1.0'
        os.environ['MAX_FRAME_RATE'] = '8.0'
        os.environ['BACKEND_URL'] = 'http://localhost:5000'
        
        logger.info("Environment variables set")
    
    def initialize_detector(self):
        """Initialize the MoviNet violence detector"""
        try:
            logger.info("Initializing MoviNet violence detector...")
            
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
                logger.info("✅ Detector initialized successfully")
                logger.info(f"Model loaded: {self.detector.model_loaded}")
                logger.info(f"Is fallback: {getattr(self.detector, 'is_fallback', False)}")
                return True
            else:
                logger.error("❌ Model failed to load within timeout")
                return False
                
        except Exception as e:
            logger.error(f"❌ Failed to initialize detector: {e}")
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
    
    def test_with_different_thresholds(self, video_name, video_path):
        """Test violence detection with different confidence thresholds"""
        logger.info(f"\n{'='*80}")
        logger.info(f"Testing {video_name} with different thresholds")
        logger.info(f"{'='*80}")
        
        try:
            # Extract frames
            frames = self.extract_frames_from_video(video_path, max_frames=50)
            if not frames:
                logger.error(f"❌ No frames extracted from {video_name}")
                return {}
            
            threshold_results = {}
            
            for threshold in self.thresholds:
                logger.info(f"\n--- Testing with threshold: {threshold} ---")
                
                # Set threshold
                self.detector.set_threshold(threshold)
                
                # Process frames in batches
                batch_size = 16  # MoviNet requires 16 frames
                violence_detections = []
                confidence_scores = []
                detection_types = []
                max_confidence = 0.0
                max_confidence_type = "normal"
                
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
                        logger.info(f"🔥 Violence detected in batch {i//batch_size + 1}: "
                                  f"confidence={result['confidence']:.3f}, type={result['type']}")
                    else:
                        violence_detections.append(False)
                        confidence_scores.append(result['confidence'])
                        detection_types.append(result['type'])
                        logger.info(f"✅ No violence in batch {i//batch_size + 1}: "
                                  f"confidence={result['confidence']:.3f}, type={result['type']}")
                    
                    # Track maximum confidence
                    if result['confidence'] > max_confidence:
                        max_confidence = result['confidence']
                        max_confidence_type = result['type']
                
                # Analyze results for this threshold
                total_batches = len(violence_detections)
                violence_batches = sum(violence_detections)
                violence_ratio = violence_batches / total_batches if total_batches > 0 else 0
                avg_confidence = np.mean(confidence_scores) if confidence_scores else 0
                
                threshold_results[threshold] = {
                    'total_batches': total_batches,
                    'violence_batches': violence_batches,
                    'violence_ratio': violence_ratio,
                    'avg_confidence': avg_confidence,
                    'max_confidence': max_confidence,
                    'max_confidence_type': max_confidence_type,
                    'confidence_scores': confidence_scores,
                    'detection_types': detection_types
                }
                
                logger.info(f"📊 Results for threshold {threshold}:")
                logger.info(f"   Violence ratio: {violence_ratio:.2%}")
                logger.info(f"   Average confidence: {avg_confidence:.3f}")
                logger.info(f"   Max confidence: {max_confidence:.3f} ({max_confidence_type})")
            
            return threshold_results
            
        except Exception as e:
            logger.error(f"❌ Error testing {video_name}: {e}")
            traceback.print_exc()
            return {}
    
    def analyze_model_behavior(self):
        """Analyze the model's behavior and characteristics"""
        logger.info("\n" + "="*80)
        logger.info("ANALYZING MODEL BEHAVIOR")
        logger.info("="*80)
        
        try:
            # Get system stats
            stats = self.detector.get_system_stats()
            logger.info(f"System Stats: {json.dumps(stats, indent=2)}")
            
            # Test with synthetic data
            logger.info("\n--- Testing with synthetic data ---")
            
            # Create synthetic frames with different characteristics
            synthetic_tests = {
                'black_frames': [np.zeros((480, 640, 3), dtype=np.uint8) for _ in range(16)],
                'white_frames': [np.full((480, 640, 3), 255, dtype=np.uint8) for _ in range(16)],
                'random_frames': [np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8) for _ in range(16)],
                'red_frames': [np.full((480, 640, 3), [0, 0, 255], dtype=np.uint8) for _ in range(16)]
            }
            
            for test_name, frames in synthetic_tests.items():
                logger.info(f"\nTesting {test_name}...")
                result = self.detector.process_frame_batch(frames, camera_id=f"synthetic_{test_name}")
                logger.info(f"Result: {result}")
            
            # Test violence class mapping
            logger.info("\n--- Testing violence class mapping ---")
            logger.info(f"Supported violence classes: {len(self.detector.violence_class_indices)}")
            logger.info(f"Violence class names: {len(self.detector.violence_class_names)}")
            logger.info(f"Severity mappings: {len(self.detector.severity_mapping)}")
            
            # Show some example mappings
            sample_classes = list(self.detector.violence_class_indices.items())[:5]
            logger.info(f"Sample violence classes: {sample_classes}")
            
            return True
            
        except Exception as e:
            logger.error(f"❌ Error analyzing model behavior: {e}")
            traceback.print_exc()
            return False
    
    def generate_comprehensive_report(self):
        """Generate comprehensive analysis report"""
        logger.info("\n" + "="*80)
        logger.info("GENERATING COMPREHENSIVE ANALYSIS REPORT")
        logger.info("="*80)
        
        # Test all videos with different thresholds
        all_results = {}
        
        for video_name, video_path in self.test_videos.items():
            if os.path.exists(video_path):
                logger.info(f"\nTesting {video_name}...")
                results = self.test_with_different_thresholds(video_name, video_path)
                all_results[video_name] = results
        
        # Analyze model behavior
        self.analyze_model_behavior()
        
        # Generate summary report
        self.generate_summary_report(all_results)
        
        return all_results
    
    def generate_summary_report(self, all_results):
        """Generate summary report with recommendations"""
        logger.info("\n" + "="*80)
        logger.info("📋 COMPREHENSIVE ANALYSIS SUMMARY")
        logger.info("="*80)
        
        # Overall assessment
        logger.info("\n🎯 OVERALL ASSESSMENT:")
        
        # Check if model is working
        model_working = self.detector.model_loaded and not getattr(self.detector, 'is_fallback', False)
        logger.info(f"✅ Model Status: {'Working' if model_working else 'Fallback/Error'}")
        
        # Analyze threshold sensitivity
        logger.info("\n📊 THRESHOLD SENSITIVITY ANALYSIS:")
        
        for video_name, threshold_results in all_results.items():
            logger.info(f"\n{video_name.upper()}:")
            
            for threshold, results in threshold_results.items():
                violence_ratio = results['violence_ratio']
                max_conf = results['max_confidence']
                avg_conf = results['avg_confidence']
                
                logger.info(f"  Threshold {threshold}: "
                          f"violence_ratio={violence_ratio:.1%}, "
                          f"max_conf={max_conf:.3f}, "
                          f"avg_conf={avg_conf:.3f}")
        
        # Identify optimal thresholds
        logger.info("\n🎯 OPTIMAL THRESHOLD ANALYSIS:")
        
        for video_name, threshold_results in all_results.items():
            logger.info(f"\n{video_name}:")
            
            # Find threshold where violence detection starts
            violence_started = False
            optimal_threshold = None
            
            for threshold in sorted(threshold_results.keys()):
                violence_ratio = threshold_results[threshold]['violence_ratio']
                
                if violence_ratio > 0.1 and not violence_started:  # 10% violence detection
                    violence_started = True
                    optimal_threshold = threshold
                    logger.info(f"  Violence detection starts at threshold: {threshold}")
                    break
            
            if not violence_started:
                logger.info(f"  No significant violence detection found (max ratio: "
                          f"{max([r['violence_ratio'] for r in threshold_results.values()]):.1%})")
        
        # Model performance analysis
        logger.info("\n⚡ MODEL PERFORMANCE ANALYSIS:")
        
        # Check processing speed
        test_frames = [np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8) for _ in range(16)]
        start_time = time.time()
        result = self.detector.process_frame_batch(test_frames, camera_id="perf_test")
        processing_time = time.time() - start_time
        
        logger.info(f"Processing speed: {processing_time:.3f} seconds per batch")
        logger.info(f"FPS equivalent: {16/processing_time:.1f} frames per second")
        
        # Memory usage estimation
        import psutil
        try:
            process = psutil.Process()
            memory_mb = process.memory_info().rss / 1024 / 1024
            logger.info(f"Memory usage: {memory_mb:.1f} MB")
        except ImportError:
            logger.info("Memory usage: psutil not available")
        
        # Recommendations
        logger.info("\n💡 RECOMMENDATIONS:")
        
        if not model_working:
            logger.info("❌ CRITICAL ISSUES:")
            logger.info("   - Model failed to load properly")
            logger.info("   - Check TensorFlow installation and dependencies")
            logger.info("   - Verify internet connection for model download")
            logger.info("   - Consider using fallback model for testing")
        
        # Analyze detection patterns
        max_confidences = []
        for video_results in all_results.values():
            for threshold_results in video_results.values():
                max_confidences.append(threshold_results['max_confidence'])
        
        if max_confidences:
            max_overall = max(max_confidences)
            logger.info(f"\n📈 DETECTION ANALYSIS:")
            logger.info(f"   Maximum confidence across all tests: {max_overall:.3f}")
            
            if max_overall < 0.1:
                logger.info("   ⚠️  Very low confidence scores detected")
                logger.info("   - Model may not be recognizing content properly")
                logger.info("   - Consider retraining or using different model")
            elif max_overall < 0.3:
                logger.info("   ⚠️  Low confidence scores detected")
                logger.info("   - Consider lowering threshold for testing")
                logger.info("   - Model may need fine-tuning")
            else:
                logger.info("   ✅ Reasonable confidence scores detected")
        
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
                    max_conf = max([r['max_confidence'] for r in all_results[video_name].values()])
                    logger.info(f"     Maximum confidence: {max_conf:.3f}")
        
        logger.info("\n" + "="*80)
        logger.info("ANALYSIS COMPLETE")
        logger.info("="*80)

def main():
    """Main analysis execution"""
    analyzer = DetailedAnalysisReport()
    
    # Setup
    analyzer.setup_environment()
    
    # Initialize detector
    if not analyzer.initialize_detector():
        logger.error("Failed to initialize detector")
        return
    
    # Run comprehensive analysis
    analyzer.generate_comprehensive_report()

if __name__ == "__main__":
    main() 