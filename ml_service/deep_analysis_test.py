#!/usr/bin/env python3
"""
Deep Analysis Test for MoviNet Violence Detector
Tests the detector with real videos from the public folder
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
        logging.FileHandler("deep_analysis.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger('DeepAnalysis')

# Add the app/services directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app', 'services'))

class DeepAnalysisTest:
    def __init__(self):
        self.test_results = {}
        self.detector = None
        self.video_results = {}
        
        # Test videos from public folder
        self.test_videos = {
            'violence': '../public/violence.mp4',
            'violence1': '../public/violence1.mp4', 
            'nonViolence': '../public/nonViolence.mp4',
            'unbelieve': '../public/unbelieve.mp4'
        }
    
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
    
    def check_video_files(self):
        """Check if test video files exist"""
        logger.info("Checking test video files...")
        
        missing_videos = []
        for name, path in self.test_videos.items():
            if os.path.exists(path):
                file_size = os.path.getsize(path) / (1024 * 1024)  # MB
                logger.info(f"✅ {name}: {path} ({file_size:.1f} MB)")
            else:
                missing_videos.append(name)
                logger.warning(f"❌ {name}: {path} - NOT FOUND")
        
        if missing_videos:
            logger.warning(f"Missing videos: {missing_videos}")
        
        return len(missing_videos) == 0
    
    def extract_frames_from_video(self, video_path, max_frames=100):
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
    
    def test_video_detection(self, video_name, video_path, expected_violence=True):
        """Test violence detection on a specific video"""
        logger.info(f"\n{'='*60}")
        logger.info(f"Testing video: {video_name}")
        logger.info(f"Path: {video_path}")
        logger.info(f"Expected violence: {expected_violence}")
        logger.info(f"{'='*60}")
        
        try:
            # Extract frames
            frames = self.extract_frames_from_video(video_path, max_frames=50)
            if not frames:
                logger.error(f"❌ No frames extracted from {video_name}")
                return False
            
            # Process frames in batches
            batch_size = 16  # MoviNet requires 16 frames
            violence_detections = []
            confidence_scores = []
            detection_types = []
            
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
            
            # Analyze results
            total_batches = len(violence_detections)
            violence_batches = sum(violence_detections)
            violence_ratio = violence_batches / total_batches if total_batches > 0 else 0
            avg_confidence = np.mean(confidence_scores) if confidence_scores else 0
            
            # Determine if test passed
            if expected_violence:
                test_passed = violence_ratio > 0.3  # At least 30% of batches should detect violence
            else:
                test_passed = violence_ratio < 0.2  # Less than 20% should detect violence
            
            # Store results
            self.video_results[video_name] = {
                'expected_violence': expected_violence,
                'total_batches': total_batches,
                'violence_batches': violence_batches,
                'violence_ratio': violence_ratio,
                'avg_confidence': avg_confidence,
                'confidence_scores': confidence_scores,
                'detection_types': detection_types,
                'test_passed': test_passed
            }
            
            logger.info(f"\n📊 Results for {video_name}:")
            logger.info(f"   Total batches: {total_batches}")
            logger.info(f"   Violence batches: {violence_batches}")
            logger.info(f"   Violence ratio: {violence_ratio:.2%}")
            logger.info(f"   Average confidence: {avg_confidence:.3f}")
            logger.info(f"   Test passed: {'✅' if test_passed else '❌'}")
            
            return test_passed
            
        except Exception as e:
            logger.error(f"❌ Error testing {video_name}: {e}")
            traceback.print_exc()
            return False
    
    def test_detector_functionality(self):
        """Test core detector functionality"""
        logger.info("\n" + "="*60)
        logger.info("Testing core detector functionality")
        logger.info("="*60)
        
        try:
            # Test 1: Model loading
            model_loaded = self.detector.model_loaded
            is_fallback = getattr(self.detector, 'is_fallback', False)
            
            logger.info(f"✅ Model loaded: {model_loaded}")
            logger.info(f"✅ Is fallback: {is_fallback}")
            
            # Test 2: Frame buffer management
            test_frame = np.zeros((480, 640, 3), dtype=np.uint8)
            buffer_full = self.detector.add_frame_to_buffer(test_frame, "test_camera")
            
            logger.info(f"✅ Frame buffer test: {buffer_full}")
            
            # Test 3: Input validation
            valid_frames = [np.zeros((480, 640, 3), dtype=np.uint8) for _ in range(16)]
            invalid_frames = [None] * 16
            
            valid_result = self.detector._validate_input(valid_frames)
            invalid_result = self.detector._validate_input(invalid_frames)
            
            logger.info(f"✅ Input validation test: valid={valid_result}, invalid={invalid_result}")
            
            # Test 4: Statistics
            stats = self.detector.get_system_stats()
            logger.info(f"✅ System stats: {json.dumps(stats, indent=2)}")
            
            return True
            
        except Exception as e:
            logger.error(f"❌ Functionality test failed: {e}")
            traceback.print_exc()
            return False
    
    def test_performance(self):
        """Test detector performance"""
        logger.info("\n" + "="*60)
        logger.info("Testing detector performance")
        logger.info("="*60)
        
        try:
            # Generate test frames
            test_frames = [np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8) for _ in range(16)]
            
            # Test processing speed
            start_time = time.time()
            result = self.detector.process_frame_batch(test_frames, camera_id="perf_test")
            processing_time = time.time() - start_time
            
            logger.info(f"✅ Processing time: {processing_time:.3f} seconds")
            logger.info(f"✅ Result: {result}")
            
            # Test memory usage (basic)
            import psutil
            process = psutil.Process()
            memory_mb = process.memory_info().rss / 1024 / 1024
            logger.info(f"✅ Memory usage: {memory_mb:.1f} MB")
            
            return processing_time < 5.0  # Should process in under 5 seconds
            
        except Exception as e:
            logger.error(f"❌ Performance test failed: {e}")
            traceback.print_exc()
            return False
    
    def run_comprehensive_test(self):
        """Run comprehensive test suite"""
        logger.info("🚀 Starting comprehensive MoviNet violence detector analysis")
        
        # Step 1: Setup
        self.setup_environment()
        
        # Step 2: Check video files
        if not self.check_video_files():
            logger.error("❌ Video files not found, but continuing with other tests")
        
        # Step 3: Initialize detector
        if not self.initialize_detector():
            logger.error("❌ Failed to initialize detector")
            return False
        
        # Step 4: Test core functionality
        functionality_ok = self.test_detector_functionality()
        
        # Step 5: Test performance
        performance_ok = self.test_performance()
        
        # Step 6: Test with videos
        video_tests = []
        for video_name, video_path in self.test_videos.items():
            if os.path.exists(video_path):
                # Determine expected result based on video name
                expected_violence = 'violence' in video_name.lower()
                result = self.test_video_detection(video_name, video_path, expected_violence)
                video_tests.append(result)
        
        # Step 7: Generate summary
        self.generate_summary(functionality_ok, performance_ok, video_tests)
        
        return True
    
    def generate_summary(self, functionality_ok, performance_ok, video_tests):
        """Generate comprehensive test summary"""
        logger.info("\n" + "="*80)
        logger.info("📋 COMPREHENSIVE ANALYSIS SUMMARY")
        logger.info("="*80)
        
        # Overall status
        total_tests = 2 + len(video_tests)  # functionality + performance + video tests
        passed_tests = sum([functionality_ok, performance_ok] + video_tests)
        
        logger.info(f"🎯 Overall Results: {passed_tests}/{total_tests} tests passed")
        
        # Core functionality
        logger.info(f"\n🔧 Core Functionality: {'✅ PASS' if functionality_ok else '❌ FAIL'}")
        
        # Performance
        logger.info(f"⚡ Performance: {'✅ PASS' if performance_ok else '❌ FAIL'}")
        
        # Video test results
        logger.info(f"\n🎬 Video Analysis Results:")
        for video_name, video_path in self.test_videos.items():
            if video_name in self.video_results:
                result = self.video_results[video_name]
                status = "✅ PASS" if result['test_passed'] else "❌ FAIL"
                logger.info(f"   {video_name}: {status} "
                          f"(violence ratio: {result['violence_ratio']:.1%}, "
                          f"avg confidence: {result['avg_confidence']:.3f})")
        
        # Detailed video analysis
        logger.info(f"\n📊 Detailed Video Analysis:")
        for video_name, result in self.video_results.items():
            logger.info(f"\n   {video_name.upper()}:")
            logger.info(f"     Expected violence: {result['expected_violence']}")
            logger.info(f"     Violence ratio: {result['violence_ratio']:.1%}")
            logger.info(f"     Average confidence: {result['avg_confidence']:.3f}")
            logger.info(f"     Detection types: {set(result['detection_types'])}")
        
        # Recommendations
        logger.info(f"\n💡 Recommendations:")
        if passed_tests < total_tests:
            logger.info("   - Review model loading and initialization")
            logger.info("   - Check video file paths and formats")
            logger.info("   - Verify TensorFlow and OpenCV installations")
        else:
            logger.info("   - All tests passed! System is working correctly")
            logger.info("   - Consider fine-tuning confidence thresholds")
            logger.info("   - Monitor performance in production")
        
        logger.info("="*80)

def main():
    """Main test execution"""
    test = DeepAnalysisTest()
    test.run_comprehensive_test()

if __name__ == "__main__":
    main() 