#!/usr/bin/env python3
"""
Test Threaded MoviNet A2 Stream Violence Detector
- Streams frames from videos in public/
- Uses temporal smoothing results from the threaded detector
- Labels videos as violent if violence ratio > 15%
"""

import cv2
import numpy as np
import time
import logging
import sys
import os

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("threaded_detector_test.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger('ThreadedDetectorTest')

# Add the app/services directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app', 'services'))

class ThreadedDetectorTest:
    def __init__(self):
        self.detector = None
        self.test_results = {}

        # Test videos from public folder
        self.test_videos = {
            'violence': '../public/violence.mp4',
            'violence1': '../public/violence1.mp4',
            'nonViolence': '../public/nonViolence.mp4',
        }

        # Violence ratio labeling threshold
        self.video_label_ratio_threshold = 0.15

    def setup_environment(self):
        logger.info("Setting up test environment...")
        os.environ['CONFIDENCE_THRESHOLD'] = '0.3'  # start with 30%
        os.environ['DETECTION_INTERVAL'] = '1.0'
        os.environ['MAX_FRAME_RATE'] = '8.0'
        os.environ['BACKEND_URL'] = 'http://localhost:5000'
        os.environ['MAX_WORKERS'] = '2'
        os.environ['MAX_GPU_CONCURRENT'] = '1'
        logger.info("Environment variables set")

    def initialize_detector(self):
        try:
            logger.info("Initializing Threaded MoviNet detector...")
            from threaded_movinet_detector import get_threaded_detector
            self.detector = get_threaded_detector()

            max_wait = 60
            waited = 0
            while not self.detector.model_loaded and waited < max_wait:
                time.sleep(1)
                waited += 1
                logger.info(f"Waiting for model to load... ({waited}/{max_wait})")

            if self.detector.model_loaded:
                logger.info("✅ Threaded detector initialized successfully")
                logger.info(f"Model loaded: {self.detector.model_loaded}")
                logger.info(f"Is fallback: {self.detector.is_fallback}")
                return True
            else:
                logger.error("❌ Model failed to load in time")
                return False
        except Exception as e:
            logger.exception(f"❌ Failed to initialize threaded detector: {e}")
            return False

    def stream_video(self, video_path, camera_id):
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            logger.error(f"❌ Could not open video: {video_path}")
            return []

        results = []
        frame_index = 0
        start_time = time.time()
        try:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break
                frame = cv2.resize(frame, (640, 480))

                # Send frame to detector
                result = self.detector.process_frame(frame, camera_id=camera_id)
                # Only record concrete results (not 'processing') when present
                if result and result.get('type') not in ('processing', 'queue_full', 'no_processor', 'error'):
                    results.append(result)

                frame_index += 1
                # Keep a modest FPS to avoid overloading
                time.sleep(0.05)
        finally:
            cap.release()
        elapsed = time.time() - start_time
        logger.info(f"✅ Streamed {frame_index} frames from {camera_id} in {elapsed:.2f}s")
        return results

    def analyze_results(self, results):
        if not results:
            return {
                'total_batches': 0,
                'violence_batches': 0,
                'violence_ratio': 0.0,
                'avg_confidence': 0.0,
                'max_confidence': 0.0,
                'video_label': 'NON-VIOLENT'
            }
        is_violences = [r.get('is_violence', False) for r in results]
        confidences = [float(r.get('confidence', 0.0)) for r in results]
        total_batches = len(is_violences)
        violence_batches = sum(1 for v in is_violences if v)
        violence_ratio = (violence_batches / total_batches) if total_batches > 0 else 0.0
        avg_confidence = float(np.mean(confidences)) if confidences else 0.0
        max_confidence = float(max(confidences)) if confidences else 0.0
        video_label = "VIOLENT" if violence_ratio > self.video_label_ratio_threshold else "NON-VIOLENT"
        return {
            'total_batches': total_batches,
            'violence_batches': violence_batches,
            'violence_ratio': violence_ratio,
            'avg_confidence': avg_confidence,
            'max_confidence': max_confidence,
            'video_label': video_label
        }

    def test_all_videos(self):
        all_results = {}
        for name, path in self.test_videos.items():
            if not os.path.exists(path):
                logger.warning(f"❌ Video not found: {path}")
                continue
            logger.info("\n" + "="*60)
            logger.info(f"Testing {name}")
            logger.info("="*60)

            camera_id = f"threaded_test_{name}"
            # Register explicitly to start the camera processor early
            self.detector.register_camera(camera_id)
            time.sleep(0.5)

            results = self.stream_video(path, camera_id)
            stats = self.analyze_results(results)

            logger.info(f"📊 Results for {name}:")
            logger.info(f"   Classification: {stats['video_label']}")
            logger.info(f"   Violence ratio: {stats['violence_ratio']:.1%}")
            logger.info(f"   Max confidence: {stats['max_confidence']:.3f}")
            logger.info(f"   Avg confidence: {stats['avg_confidence']:.3f}")

            all_results[name] = stats

            # Unregister camera to clean up thread
            self.detector.unregister_camera(camera_id)
            time.sleep(0.2)
        return all_results

    def run(self):
        logger.info("🚀 Starting threaded MoviNet detector test")
        self.setup_environment()
        if not self.initialize_detector():
            logger.error("❌ Initialization failed")
            return False
        results = self.test_all_videos()

        # Print compact summary
        logger.info("\n" + "="*80)
        logger.info("📋 THREADED DETECTOR TEST SUMMARY")
        logger.info("="*80)
        for name, stats in results.items():
            logger.info(f"{name}: label={stats['video_label']}, ratio={stats['violence_ratio']:.1%}, max_conf={stats['max_confidence']:.3f}")
        logger.info("="*80)

        # Shutdown detector gracefully
        try:
            self.detector.shutdown()
        except Exception:
            pass
        return True


def main():
    test = ThreadedDetectorTest()
    test.run()

if __name__ == "__main__":
    main() 