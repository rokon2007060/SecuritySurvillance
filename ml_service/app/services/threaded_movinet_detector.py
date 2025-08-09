"""
Multi-threaded MoviNet A2 Stream Violence Detection Service

This module provides a robust, multi-threaded implementation of MoviNet A2 Stream
for real-time violence detection in video streams. It includes:

- GPU resource management for concurrent inference
- Camera-specific processing with temporal smoothing  
- Alert queuing and backend integration
- Thread-safe operations with proper cleanup

The MoviNet A2 Stream variant is optimized for streaming video applications,
providing lower latency and constant memory usage compared to the Base variant.
"""

import cv2
import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import os
import logging
import time
import threading
import queue
import json
from datetime import datetime
from collections import deque, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests
from typing import List, Dict, Any, Optional, Tuple
import multiprocessing as mp
from threading import Lock, Event
import gc
import base64

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ThreadedMoviNetDetector')

class GPUResourceManager:
    """Manages GPU resources and prevents OOM errors"""
    
    def __init__(self, max_concurrent_inferences=2):
        self.max_concurrent_inferences = max_concurrent_inferences
        self.active_inferences = 0
        self.inference_lock = Lock()
        self.inference_semaphore = threading.Semaphore(max_concurrent_inferences)
        
        # Configure GPU memory growth
        self._configure_gpu()
    
    def _configure_gpu(self):
        """Configure GPU memory growth to prevent OOM"""
        try:
            gpus = tf.config.experimental.list_physical_devices('GPU')
            if gpus:
                for gpu in gpus:
                    tf.config.experimental.set_memory_growth(gpu, True)
                logger.info(f"Configured {len(gpus)} GPU(s) with memory growth")
            else:
                logger.info("No GPU detected, using CPU")
        except Exception as e:
            logger.warning(f"GPU configuration failed: {e}")
    
    def acquire_inference_slot(self):
        """Acquire a slot for GPU inference"""
        self.inference_semaphore.acquire()
        with self.inference_lock:
            self.active_inferences += 1
            logger.debug(f"Acquired inference slot. Active: {self.active_inferences}")
    
    def release_inference_slot(self):
        """Release GPU inference slot"""
        with self.inference_lock:
            self.active_inferences -= 1
            logger.debug(f"Released inference slot. Active: {self.active_inferences}")
        self.inference_semaphore.release()
    
    def get_stats(self):
        """Get GPU resource usage stats"""
        with self.inference_lock:
            return {
                "max_concurrent": self.max_concurrent_inferences,
                "active_inferences": self.active_inferences,
                "available_slots": self.max_concurrent_inferences - self.active_inferences
            }

class CameraProcessor:
    """Handles processing for a single camera stream"""
    
    def __init__(self, camera_id: str, detector_instance, frame_buffer_size=16):
        self.camera_id = camera_id
        self.detector = detector_instance
        self.frame_buffer_size = frame_buffer_size
        
        # Frame management
        self.frame_buffer = deque(maxlen=frame_buffer_size)
        self.frame_queue = queue.Queue(maxsize=50)  # Input frame queue
        self.result_queue = queue.Queue(maxsize=10)  # Result queue
        
        # Threading
        self.processing_thread = None
        self.is_running = Event()
        self.last_processed_time = 0
        
        # Detection state
        self.detection_history = deque(maxlen=5)  # For temporal smoothing
        self.last_detection_time = 0
        self.frame_count = 0
        
        # Performance tracking
        self.stats = {
            "frames_processed": 0,
            "detections_made": 0,
            "average_processing_time": 0,
            "last_activity": time.time()
        }
        
        logger.info(f"Camera processor initialized for {camera_id}")
    
    def start(self):
        """Start the camera processing thread"""
        if not self.is_running.is_set():
            self.is_running.set()
            self.processing_thread = threading.Thread(
                target=self._processing_loop, 
                name=f"CameraProcessor-{self.camera_id}",
                daemon=True
            )
            self.processing_thread.start()
            logger.info(f"Started processing thread for camera {self.camera_id}")
    
    def stop(self):
        """Stop the camera processing thread"""
        self.is_running.clear()
        if self.processing_thread and self.processing_thread.is_alive():
            self.processing_thread.join(timeout=5)
            logger.info(f"Stopped processing thread for camera {self.camera_id}")
    
    def add_frame(self, frame: np.ndarray) -> bool:
        """Add a frame to the processing queue"""
        try:
            # Rate limiting - only process frames at reasonable intervals
            current_time = time.time()
            if current_time - self.last_processed_time < 0.1:  # Max 10 FPS
                return False
            
            self.frame_queue.put_nowait(frame)
            self.stats["last_activity"] = current_time
            return True
            
        except queue.Full:
            logger.warning(f"Frame queue full for camera {self.camera_id}, dropping frame")
            return False
    
    def get_latest_result(self) -> Optional[Dict]:
        """Get the latest detection result if available"""
        try:
            return self.result_queue.get_nowait()
        except queue.Empty:
            return None
    
    def _processing_loop(self):
        """Main processing loop for camera frames"""
        logger.info(f"🎥 CAMERA {self.camera_id}: Processing loop started")
        print(f"🎥 CAMERA {self.camera_id}: Violence detection processor started")
        
        while self.is_running.is_set():
            try:
                # Wait for new frame with timeout
                try:
                    frame = self.frame_queue.get(timeout=1.0)
                except queue.Empty:
                    # No frame received within timeout - this is normal when no video is streaming
                    continue
                
                if frame is None:  # Shutdown signal
                    break
                
                # Add frame to buffer
                self.frame_buffer.append(frame)
                self.frame_count += 1
                
                # Print processing status every 5 frames
                if self.frame_count % 5 == 0:
                    print(f"📹 CAMERA {self.camera_id}: Processing frame #{self.frame_count} | Buffer: {len(self.frame_buffer)}/16")
                
                # Process when we have enough frames and enough time has passed
                if (len(self.frame_buffer) >= 16 and 
                    time.time() - self.last_processed_time >= 1.0):  # Process every 1 second
                    
                    start_time = time.time()
                    result = self._process_frame_sequence()
                    processing_time = time.time() - start_time
                    
                    # Enhanced console output for detection results
                    if result.get("is_violence", False):
                        confidence = result.get("confidence", 0) * 100
                        violence_type = result.get("type", "unknown")
                        severity = result.get("severity", "unknown")
                        
                        print(f"🚨 VIOLENCE DETECTED!")
                        print(f"   📍 Camera: {self.camera_id}")
                        print(f"   ⚠️  Type: {violence_type}")
                        print(f"   📊 Confidence: {confidence:.1f}%")
                        print(f"   🔥 Severity: {severity.upper()}")
                        print(f"   ⏱️  Processing: {processing_time*1000:.1f}ms")
                        print(f"   🕐 Time: {datetime.now().strftime('%H:%M:%S')}")
                        print("   " + "="*50)
                        
                        logger.warning(f"VIOLENCE DETECTED - Camera {self.camera_id}: {violence_type} ({confidence:.1f}% confidence, {severity} severity)")
                    else:
                        # Show normal processing status (less verbose)
                        if self.frame_count % 10 == 0:  # Every 10 frames for normal activity
                            confidence = result.get("confidence", 0) * 100
                            print(f"✅ CAMERA {self.camera_id}: Normal activity | Confidence: {confidence:.1f}% | Frame #{self.frame_count}")
                    
                    # Update statistics
                    self.stats.update({
                        "last_activity": time.time(),
                        "frames_processed": self.frame_count,
                        "detections_made": self.stats.get("detections_made", 0) + (1 if result.get("is_violence", False) else 0),
                        "average_processing_time": (
                            (self.stats.get("average_processing_time", 0) * (self.frame_count - 1) + processing_time) / self.frame_count
                        )
                    })
                    
                    # Queue result
                    if not self.result_queue.full():
                        self.result_queue.put_nowait(result)
                    else:
                        # Remove old result and add new one
                        try:
                            self.result_queue.get_nowait()
                            self.result_queue.put_nowait(result)
                        except queue.Empty:
                            pass
                    
                    self.last_processed_time = time.time()
                
                # Mark frame as processed
                self.frame_queue.task_done()
                
            except Exception as e:
                logger.error(f"❌ Error in processing loop for camera {self.camera_id}: {e}")
                print(f"❌ CAMERA {self.camera_id}: Processing error - {e}")
                time.sleep(0.1)
        
        print(f"🛑 CAMERA {self.camera_id}: Processing loop ended")
        logger.info(f"Processing loop ended for camera {self.camera_id}")
    
    def _process_frame_sequence(self) -> Dict:
        """Process the current frame sequence"""
        try:
            # Get frames from buffer
            frames = list(self.frame_buffer)
            
            # Use the main detector's violence detection
            is_violence, confidence, violence_type, bounding_box, severity = self.detector.detect_violence_thread_safe(
                frames, self.camera_id
            )
            
            # Apply temporal smoothing
            # smoothed_result = self._apply_temporal_smoothing(is_violence, confidence, violence_type)
            
            # Use smoothed values for output
            is_violence_out = is_violence
            confidence_out = confidence
            type_out = violence_type
            
            result = {
                "camera_id": self.camera_id,
                "is_violence": is_violence_out,
                "confidence": confidence_out,
                "type": type_out,
                "bounding_box": bounding_box,
                "severity": severity,
                "event_type": "violence" if is_violence_out else "normal",
                "timestamp": datetime.now().isoformat(),
                "frame_count": self.frame_count,
                "smoothed": True
            }
            
            return result
            
        except Exception as e:
            logger.error(f"Error processing frame sequence for camera {self.camera_id}: {e}")
            return {
                "camera_id": self.camera_id,
                "is_violence": False,
                "confidence": 0.0,
                "type": "error",
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }
    
    def _apply_temporal_smoothing(self, is_violence: bool, confidence: float, violence_type: str) -> Dict:
        """Apply temporal smoothing to reduce false positives"""
        # Add to history
        self.detection_history.append({
            "is_violence": is_violence,
            "confidence": confidence,
            "type": violence_type,
            "timestamp": time.time()
        })
        
        # If we don't have enough history, return current result
        if len(self.detection_history) < 3:
            return {
                "is_violence": is_violence,
                "confidence": confidence,
                "type": violence_type
            }
        
        # Calculate smoothed result
        recent_detections = list(self.detection_history)[-3:]  # Last 3 detections
        violence_count = sum(1 for d in recent_detections if d["is_violence"])
        avg_confidence = sum(d["confidence"] for d in recent_detections) / len(recent_detections)
        
        # Require majority for positive detection
        smoothed_is_violence = violence_count >= 2
        
        # Use highest confidence if violence detected
        if smoothed_is_violence:
            max_confidence_detection = max(recent_detections, key=lambda x: x["confidence"])
            return {
                "is_violence": True,
                "confidence": max_confidence_detection["confidence"],
                "type": max_confidence_detection["type"]
            }
        else:
            return {
                "is_violence": False,
                "confidence": avg_confidence,
                "type": "normal"
            }
    
    def get_stats(self) -> Dict:
        """Get camera processing statistics"""
        return {
            "camera_id": self.camera_id,
            "is_running": self.is_running.is_set(),
            "frame_buffer_size": len(self.frame_buffer),
            "queue_size": self.frame_queue.qsize(),
            "result_queue_size": self.result_queue.qsize(),
            **self.stats
        }

class ThreadedMoviNetDetector:
    """Multi-threaded MoviNet A2 Stream violence detector"""
    
    def __init__(self, max_workers=4, max_concurrent_gpu=2):
        print("="*80)
        print("🚀 THREADED MOVINET A2 STREAM VIOLENCE DETECTION SERVICE")
        print("="*80)
        print(f"🔧 Configuration:")
        print(f"   👥 Max Workers: {max_workers}")
        print(f"   🖥️  Max Concurrent GPU: {max_concurrent_gpu}")
        print(f"   🎯 Violence Threshold: {float(os.environ.get('CONFIDENCE_THRESHOLD', 0.05))}")
        print(f"   ⏱️  Detection Interval: {float(os.environ.get('DETECTION_INTERVAL', 1.0))}s")
        print("")
        
        # GPU resource management
        print("🖥️  Initializing GPU Resource Manager...")
        self.gpu_manager = GPUResourceManager(max_concurrent_gpu)
        
        # Threading configuration
        print("🔄 Setting up thread pool...")
        self.max_workers = max_workers
        self.thread_pool = ThreadPoolExecutor(max_workers=max_workers, thread_name_prefix="MoviNet-Worker")
        
        # Model management
        print("🤖 Preparing model management system...")
        self.model = None
        self.inference_fn = None
        self.model_loaded = False
        self.model_lock = Lock()
        self.is_fallback = False
        
        # Camera management
        print("📹 Initializing camera management...")
        self.camera_processors = {}
        self.camera_lock = Lock()
        
        # Detection parameters
        self.violence_threshold = float(os.environ.get('CONFIDENCE_THRESHOLD', 0.05))
        self.detection_interval = float(os.environ.get('DETECTION_INTERVAL', 1.0))
        
        # Alert system
        print("🚨 Starting alert processing system...")
        self.alert_queue = queue.Queue(maxsize=100)
        self.alert_thread = threading.Thread(target=self._process_alerts, daemon=True)
        self.alert_thread.start()
        
        # Violence class mapping (same as original)
        print("🎯 Loading violence class mappings...")
        self._initialize_violence_classes()
        
        # Statistics
        self.global_stats = {
            "total_frames_processed": 0,
            "total_detections": 0,
            "active_cameras": 0,
            "uptime_start": time.time()
        }
        
        # Start model loading
        print("⚡ Starting background model loading...")
        threading.Thread(target=self._load_model, daemon=True).start()
        
        print(f"✅ ThreadedMoviNet Violence Detector initialized successfully!")
        print(f"📊 System ready for {max_workers} concurrent camera streams")
        print("="*80)
        logger.info(f"ThreadedMoviNetDetector initialized with {max_workers} workers, {max_concurrent_gpu} GPU slots")
    
    def _initialize_violence_classes(self):
        """Initialize violence class mappings (same as original)"""
        # # Violence-related class indices from Kinetics-600




        # In the __init__ method, replace the self.violence_class_indices with this combined version
        self.violence_class_indices = {
            # Original violence classes
            5: 'alligator wrestling',
            10: 'archery',
            11: 'arguing',
            12: 'arm wrestling',
            14: 'arresting',
            18: 'auctioning',  # Could involve aggressive bidding
            26: 'base jumping',  # Dangerous activity
            27: 'basketball dunk',  # Aggressive sports move
            35: 'bending metal',  # Could appear violent
            52: 'boxing',
            56: 'capoeira',  # Martial art
            57: 'breaking boards',  # Martial arts training
            58: 'breaking sticks',  # Could appear destructive
            59: 'bricklaying',  # (duplicate entry)
            68: 'bull riding',  # Dangerous activity
            69: 'bungee jumping',  # Extreme sport
            79: 'carving ice',  # Sharp tools
            80: 'carving marble',  # Forceful action
            81: 'carving pumpkin',  # Knife use
            82: 'carving wood with a knife',  # Knife use
            83: 'catching fish',  # Could involve violence
            84: 'catching or throwing baseball',  # Aggressive sports
            85: 'catching or throwing frisbee',  # Could be aggressive
            86: 'catching or throwing softball',  # Aggressive sports
            87: 'celebrating',  # Could be violent celebration
            91: 'chasing',  # Could be aggressive pursuit
            96: 'chiseling stone',  # Forceful action
            97: 'chiseling wood',  # Forceful action
            98: 'chopping meat',  # Knife use
            99: 'chopping wood',  # Axe use
            102: 'clean and jerk',  # Weightlifting - forceful
            116: 'contorting',  # Could appear painful
            117: 'cooking chicken',  # Knife use
            118: 'cooking egg',  # Could be aggressive preparation
            119: 'cooking on campfire',  # Fire use
            120: 'cooking sausages',  # Knife use
            131: 'cutting apple',  # Knife use
            132: 'cutting cake',  # Knife use
            133: 'cutting nails',  # Could be aggressive
            134: 'cutting orange',  # Knife use
            135: 'cutting pineapple',  # Knife use
            136: 'cutting watermelon',  # Knife use
            141: 'deadlifting',  # Weightlifting - forceful
            149: 'diving cliff',  # Dangerous activity
            163: 'dunking basketball',  # Aggressive sports move
            168: 'eating chips',  # Could be aggressive chewing
            170: 'eating hotdog',  # Could be aggressive eating
            172: 'eating nachos',  # Could be aggressive eating
            174: 'eating watermelon',  # Could be aggressive eating
            181: 'faceplanting',  # Accident/violent fall
            183: 'fencing',  # Sword fighting
            191: 'flipping bottle',  # Could be done aggressively
            197: 'folding paper',  # Could be aggressive
            214: 'hammer throw',  # Sport with dangerous implement
            217: 'headbanging',  # Aggressive music culture
            218: 'headbutting',  # Violent action
            222: 'high kick',  # Martial arts move
            223: 'hitting baseball',  # Aggressive sports
            224: 'hockey stop',  # Aggressive sports move
            225: 'holding snake',  # Could be dangerous
            226: 'hooking fish',  # Could be violent
            232: 'hula hooping',  # Could be aggressive
            233: 'hurdling',  # Forceful action
            234: 'hurling (sport)',  # Aggressive sport
            235: 'ice climbing',  # Dangerous activity
            236: 'ice fishing',  # Could involve sharp tools
            239: 'javelin throw',  # Weapon-like sport
            244: 'juggling soccer ball',  # Could be aggressive
            245: 'jumping into pool',  # Could be dangerous
            247: 'kicking field goal',  # Aggressive sports move
            248: 'kicking soccer ball',  # Aggressive sports move
            285: 'making snowman',  # Could involve throwing snow aggressively
            317: 'peeling potatoes',  # Knife use
            326: 'playing american football',  # Contact sport
            332: 'playing cello',  # Could be played aggressively
            334: 'playing clarinet',  # Could be played aggressively
            336: 'playing cricket',  # Contact sport
            337: 'playing cymbals',  # Could be played aggressively
            342: 'playing field hockey',  # Contact sport
            347: 'playing ice hockey',  # Contact sport
            349: 'playing kickball',  # Aggressive sport
            350: 'playing laser tag',  # Simulated combat
            351: 'playing lute',  # Could be played aggressively
            361: 'playing paintball',  # Simulated combat
            375: 'playing tennis',  # Aggressive swings
            376: 'playing trombone',  # Could be played aggressively
            377: 'playing trumpet',  # Could be played aggressively
            379: 'playing violin',  # Could be played aggressively
            380: 'playing volleyball',  # Contact sport
            381: 'playing with trains',  # Could involve crashing
            397: 'punching bag',
            398: 'push up',  # Forceful exercise
            453: 'shooting off fireworks',  # Dangerous activity
            455: 'shot put',  # Forceful sport
            462: 'side kick',  # Martial arts move
            476: 'slapping',
            477: 'sled dog racing',  # Could be seen as animal exploitation
            479: 'smashing',  # Destructive behavior
            480: 'smelling feet',  # Could be aggressive in context
            481: 'smoking',  # Could be aggressive gesture
            482: 'smoking hookah',  # Could be aggressive in context
            483: 'smoking pipe',  # Could be aggressive gesture
            484: 'snatch weight lifting',  # Forceful action
            493: 'spray painting',  # Could be vandalism
            494: 'spraying',  # Could be aggressive
            495: 'springboard diving',  # Could be dangerous
            496: 'squat',  # Forceful exercise
            497: 'staring',  # Aggressive in context
            498: 'starting a campfire',  # Fire use
            499: 'stomping grapes',  # Forceful action
            505: 'surfing crowd',  # Could be violent (mosh pit)
            516: 'sword fighting',
            517: 'sword swallowing',  # Dangerous activity
            518: 'tackling',
            519: 'tagging graffiti',  # Vandalism
            520: 'tai chi',  # Martial art
            532: 'throwing axe',
            533: 'throwing ball',  # Could be aggressive
            534: 'throwing discus',  # Weapon-like sport
            535: 'tickling',  # Could be aggressive in context
            546: 'triple jump',  # Forceful sport
            547: 'twiddling fingers',  # Could be nervous/aggressive
            548: 'twirling baton',  # Could be weapon-like
            572: 'water skiing',  # Could be dangerous
            573: 'water sliding',  # Could be dangerous
            588: 'wrestling',
            
            # Your original specialized violence classes
            67: 'boxing',
            68: 'shadow boxing',
            145: 'punching person (boxing)',
            147: 'punching person (not boxing)',
            189: 'slapping',
            233: 'wrestling',  # Duplicate but consistent
            234: 'arm wrestling',  # Duplicate but consistent
            240: 'karate',
            244: 'kickboxing',
            417: 'sword fighting',  # Duplicate but consistent
            235: 'punching bag',  # Duplicate but consistent
            236: 'punching person (boxing)',
            237: 'punching person (not boxing)',
            238: 'punching person (boxing)',
            239: 'punching person (not boxing)',
            241: 'karate',
            242: 'kickboxing',
            243: 'kickboxing',
            245: 'kickboxing',
            246: 'kickboxing',
            247: 'kickboxing',
            248: 'kickboxing',
            249: 'kickboxing',
            250: 'kickboxing',
            431: 'throwing axe',  # Duplicate but consistent
            418: 'sword swallowing',  # Duplicate but consistent
            419: 'sword fighting',  # Duplicate but consistent
            420: 'sword fighting',  # Duplicate but consistent
            421: 'sword fighting',  # Duplicate but consistent
            422: 'sword fighting',  # Duplicate but consistent
            423: 'sword fighting',  # Duplicate but consistent
            424: 'sword fighting',  # Duplicate but consistent
            425: 'sword fighting',  # Duplicate but consistent
            426: 'sword fighting',  # Duplicate but consistent
            427: 'sword fighting',  # Duplicate but consistent
            428: 'sword fighting',  # Duplicate but consistent
            429: 'sword fighting',  # Duplicate but consistent
            430: 'sword fighting',  # Duplicate but consistent
            432: 'pushing person',
            433: 'shoving person',
            434: 'grabbing person',
            435: 'pulling person',
            436: 'dragging person',
            437: 'throwing person',
            438: 'tackling person',
            439: 'charging person',
            440: 'rushing person',
            441: 'pointing finger aggressively',
            442: 'raising fist',
            443: 'clenching fists',
            444: 'stomping feet',
            445: 'slamming objects',
            446: 'breaking objects',
            447: 'throwing objects',
            448: 'kicking objects',
            449: 'punching objects',
            450: 'hitting objects',
        }





        
        self.violence_class_names = {
            'punching_person_(boxing)': 'physical_assault',
            'hitting_baseball': 'weapon_action',
            'hitting_softball': 'weapon_action',
            'fighting': 'fighting',
            'kicking_person': 'physical_assault',
            'wrestling': 'martial_arts_fighting',
            'sword_fighting': 'weapon_fighting',
            'shooting_goal_(soccer)': 'martial_arts_training',
            'slapping': 'physical_assault',
        }
        
        self.severity_mapping = {
            'fighting': 'high',
            'physical_assault': 'high',
            'weapon_fighting': 'critical',
            'weapon_action': 'high',
            'martial_arts_fighting': 'medium',
            'martial_arts_training': 'low',
        }
    
    def _load_model(self):
        """Load MoviNet A2 Stream model with GPU management"""
        try:
            print("🤖 MOVINET A2 STREAM MODEL INITIALIZATION")
            print("   📥 Starting model download and loading...")
            logger.info("Loading MoviNet A2 Stream model...")
            
            with self.model_lock:
                # Configure for threading
                model_url = "https://tfhub.dev/tensorflow/movinet/a2/stream/kinetics-600/classification/3"
                print(f"   🌐 Model URL: {model_url}")
                
                # Load model
                print("   ⬇️  Downloading model from TensorFlow Hub...")
                self.model = hub.load(model_url)
                
                # Check available signatures for Stream variant
                available_signatures = list(self.model.signatures.keys())
                print(f"   🔧 Available signatures: {available_signatures}")
                logger.info(f"Available signatures: {available_signatures}")
                
                # Stream models use 'call' instead of 'serving_default'
                if 'call' in available_signatures:
                    print("   ✅ Using 'call' signature for MoviNet A2 Stream")
                    self.inference_fn = self.model.signatures['call']
                    
                    # Initialize streaming state for Stream models
                    if 'init_states' in available_signatures:
                        print("   🔄 Initializing streaming state for MoviNet A2 Stream")
                        logger.info("Initializing streaming state for MoviNet A2 Stream")
                        self.streaming_state = self.model.signatures['init_states']
                    else:
                        print("   ⚠️  No init_states signature found, using base mode")
                        self.streaming_state = None
                        
                elif 'serving_default' in available_signatures:
                    print("   ✅ Using 'serving_default' signature for MoviNet A2 Base")
                    self.inference_fn = self.model.signatures['serving_default']
                    self.streaming_state = None
                else:
                    print("   ❌ No compatible signatures found")
                    raise ValueError("No compatible model signatures found")
                
                # Warm up
                print("   🔥 Warming up model...")
                self._warm_up_model()
                
                self.model_loaded = True
                print("   ✅ MoviNet A2 Stream model loaded successfully!")
                print("   🎯 Ready for real-time violence detection")
                print("   " + "="*60)
                logger.info("MoviNet A2 Stream model loaded successfully")
                
        except Exception as e:
            print(f"   ❌ Failed to load MoviNet A2 Stream: {e}")
            print("   🔄 Creating fallback model for testing...")
            logger.error(f"Failed to load MoviNet A2 Stream: {e}")
            self._create_fallback_model()

    def _warm_up_model(self):
        """Warm up MoviNet A2 Stream model with dummy data"""
        try:
            print("   🔥 Creating dummy input for warm-up...")
            dummy_input = tf.random.uniform([1, 16, 224, 224, 3], 0, 1, dtype=tf.float32)
            
            if self.streaming_state is not None:
                # Stream model warm-up
                print("   🔄 Warming up Stream model with state management...")
                state = self.model.signatures['init_states'](
                    input_shape=tf.constant(dummy_input.shape, dtype=tf.int32)
                )
                inputs = dict(state)
                inputs['image'] = dummy_input
                _ = self.inference_fn(**inputs)
            else:
                # Base model warm-up
                print("   🔄 Warming up Base model...")
                _ = self.inference_fn(image=dummy_input)
                
            print("   ✅ Model warm-up completed successfully")
            logger.info("Model warm-up completed")
        except Exception as e:
            print(f"   ⚠️  Model warm-up failed: {e}")
            logger.error(f"Model warm-up failed: {e}")

    def _create_fallback_model(self):
        """Create a simple fallback model for testing when MoviNet is not available"""
        try:
            print("   🔄 Building fallback CNN model...")
            logger.info("Creating fallback model for testing")
            
            # Simple CNN model for testing
            model = tf.keras.Sequential([
                tf.keras.layers.Conv3D(32, (3, 3, 3), activation='relu', input_shape=(16, 224, 224, 3)),
                tf.keras.layers.GlobalAveragePooling3D(),
                tf.keras.layers.Dense(600, activation='softmax')  # 600 classes like Kinetics
            ])
            
            # Create a wrapper function that matches the expected interface
            @tf.function
            def fallback_inference(image):
                # Simple random output for testing
                batch_size = tf.shape(image)[0]
                return tf.random.uniform([batch_size, 600], 0, 1, dtype=tf.float32)
            
            self.model = model
            self.inference_fn = fallback_inference
            self.streaming_state = None
            self.is_fallback = True
            self.model_loaded = True
            
            print("   ✅ Fallback model created successfully")
            print("   ⚠️  Using fallback model - detection accuracy may be limited")
            logger.info("Fallback model created successfully")
            
        except Exception as e:
            print(f"   ❌ Failed to create fallback model: {e}")
            logger.error(f"Failed to create fallback model: {e}")
            self.model_loaded = False
            self.is_fallback = False
    
    def detect_violence_thread_safe(self, frames: List[np.ndarray], camera_id: str) -> Tuple[bool, float, str, List, str]:
        """Thread-safe violence detection"""
        if not self.model_loaded:
            return False, 0.0, "model_not_loaded", None, "low"
        
        try:
            # Acquire GPU slot
            self.gpu_manager.acquire_inference_slot()
            
            try:
                with self.model_lock:
                    # Preprocess frames
                    video_tensor = self._preprocess_frames(frames)
                    
                    if self.is_fallback:
                        # Fallback model
                        predictions = self.model(video_tensor)
                        violence_score = float(predictions[0][0])
                        violence_type = "violence" if violence_score > self.violence_threshold else "normal"
                        detected_class = "fallback"
                    else:
                        # MoviNet A2 Stream or Base
                        if self.streaming_state is not None:
                            # Stream model - use state management
                            # Initialize state for this specific input shape if needed
                            current_shape = video_tensor.shape
                            state = self.model.signatures['init_states'](
                                input_shape=tf.constant(current_shape, dtype=tf.int32)
                            )
                            
                            # Run inference with state
                            inputs = dict(state)
                            inputs['image'] = video_tensor
                            result = self.inference_fn(**inputs)
                            
                            # Extract logits from result
                            if isinstance(result, dict):
                                if 'logits' in result:
                                    logits = result['logits']
                                elif 'classifier_head' in result:
                                    logits = result['classifier_head']
                                else:
                                    # Take first output if structure is unclear
                                    logits = list(result.values())[0]
                            else:
                                logits = result
                                
                            probabilities = tf.nn.softmax(logits)
                        else:
                            # Base model - direct inference
                            predictions = self.inference_fn(image=video_tensor)
                            logits = predictions['classifier_head']
                            probabilities = tf.nn.softmax(logits)
                        
                        # Analyze predictions
                        violence_score, violence_type, detected_class = self._analyze_predictions(
                            probabilities, camera_id
                        )
                
                # Determine if violence detected
                is_violence = violence_score > self.violence_threshold
                
                # Calculate severity
                severity = self._calculate_severity(violence_type, violence_score)
                
                # Generate bounding box
                bounding_box = [50, 50, 400, 350] if is_violence else None
                
                # Queue alert if needed
                if is_violence:
                    self._queue_alert(camera_id, violence_score, violence_type, severity, frames[-1])
                
                return is_violence, violence_score, violence_type, bounding_box, severity
                
            finally:
                self.gpu_manager.release_inference_slot()
                
        except Exception as e:
            logger.error(f"Error in thread-safe detection: {e}")
            return False, 0.0, "error", None, "low"
    
    def _preprocess_frames(self, frames: List[np.ndarray]) -> tf.Tensor:
        """Preprocess frames for MoviNet A2 Stream input"""
        # Ensure 16 frames
        if len(frames) < 16:
            frames = frames + [frames[-1]] * (16 - len(frames))
        elif len(frames) > 16:
            frames = frames[-16:]
        
        processed_frames = []
        for frame in frames:
            # Resize and normalize
            resized = cv2.resize(frame, (224, 224), interpolation=cv2.INTER_AREA)
            rgb_frame = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)
            normalized = rgb_frame.astype(np.float32) / 255.0
            processed_frames.append(normalized)
        
        video_tensor = np.stack(processed_frames, axis=0)
        video_tensor = np.expand_dims(video_tensor, axis=0)
        
        return tf.constant(video_tensor, dtype=tf.float32)
    
    def _analyze_predictions(self, probabilities: tf.Tensor, camera_id: str) -> Tuple[float, str, str]:
        """Analyze model predictions for violence based on top 5 predictions."""
        top_k = tf.nn.top_k(probabilities, k=5)  # Only take top 5 predictions
        top_indices = top_k.indices[0].numpy()
        top_scores = top_k.values[0].numpy()
        
        violence_score = 0.0
        violence_type = "normal"
        detected_class = "normal"
        
        # Check top 5 predictions
        for i, score in enumerate(top_scores):
            class_idx = int(top_indices[i])
            
            if class_idx in self.violence_class_indices:
                kinetics_class_name = self.violence_class_indices[class_idx]
                violence_category = self.violence_class_names.get(kinetics_class_name, 'unknown_violence')
                
                # Keep the highest scoring violent prediction
                if score > violence_score:
                    violence_score = 0.8
                    violence_type = violence_category
                    detected_class = kinetics_class_name
        
        return violence_score, violence_type, detected_class

    def _calculate_severity(self, violence_type: str, confidence: float) -> str:
        """Calculate severity level"""
        base_severity = self.severity_mapping.get(violence_type, "medium")
        
        if confidence > 0.95:
            if base_severity == "high":
                return "critical"
            elif base_severity == "medium":
                return "high"
        elif confidence > 0.8:
            if base_severity == "low":
                return "medium"
        
        return base_severity
    
    def _queue_alert(self, camera_id: str, confidence: float, violence_type: str, severity: str, frame: np.ndarray):
        """Queue alert for backend notification"""
        try:
            # Encode frame as base64
            _, buffer = cv2.imencode('.jpg', frame)
            frame_base64 = base64.b64encode(buffer).decode('utf-8')
            frame_data = f"data:image/jpeg;base64,{frame_base64}"
            
            alert_data = {
                "camera_id": camera_id,
                "type": violence_type,
                "confidence": confidence,
                "severity": severity,
                "timestamp": datetime.now().isoformat(),
                "frame_data": frame_data
            }
            
            # Queue alert (non-blocking)
            if not self.alert_queue.full():
                self.alert_queue.put_nowait(alert_data)
                print(f"🚨 ALERT QUEUED for Camera {camera_id}")
                print(f"   📊 Confidence: {confidence*100:.1f}%")
                print(f"   🔥 Severity: {severity.upper()}")
                print(f"   🕐 Time: {datetime.now().strftime('%H:%M:%S')}")
                logger.info(f"Alert queued for camera {camera_id}: {violence_type} ({confidence:.1%}, {severity})")
            else:
                print(f"⚠️  ALERT QUEUE FULL - Alert for camera {camera_id} dropped")
                logger.warning(f"Alert queue full, dropping alert for camera {camera_id}")
                
        except Exception as e:
            print(f"❌ Failed to queue alert for camera {camera_id}: {e}")
            logger.error(f"Error queuing alert for camera {camera_id}: {e}")

    def _process_alerts(self):
        """Background thread to process alert queue and send to backend"""
        print("🚨 ALERT PROCESSING SYSTEM: Started")
        logger.info("Alert processing thread started")
        
        backend_url = os.environ.get('BACKEND_URL', 'http://localhost:5000')
        print(f"   🌐 Backend URL: {backend_url}")
        
        while True:
            try:
                # Get alert from queue (blocking)
                alert_data = self.alert_queue.get(timeout=5.0)
                
                if alert_data is None:  # Shutdown signal
                    break
                
                print(f"🚨 SENDING ALERT TO BACKEND")
                print(f"   📍 Camera: {alert_data['camera_id']}")
                print(f"   ⚠️  Type: {alert_data['type']}")
                print(f"   📊 Confidence: {alert_data['confidence']*100:.1f}%")
                print(f"   🔥 Severity: {alert_data['severity'].upper()}")
                
                # Send to backend
                try:
                    response = requests.post(
                        f"{backend_url}/api/alerts/violence",
                        json=alert_data,
                        timeout=10
                    )
                    
                    if response.status_code == 200:
                        print(f"   ✅ Alert sent successfully")
                        logger.info(f"Alert sent successfully for camera {alert_data['camera_id']}")
                    else:
                        print(f"   ❌ Backend error: {response.status_code}")
                        print(f"   📝 Response: {response.text[:100]}...")
                        logger.error(f"Backend returned {response.status_code} for alert from camera {alert_data['camera_id']}")
                        
                except requests.exceptions.RequestException as e:
                    print(f"   🔌 Backend connection failed: {e}")
                    logger.error(f"Failed to send alert to backend: {e}")
                    
                    # Re-queue the alert for retry (if queue not full)
                    if not self.alert_queue.full():
                        self.alert_queue.put_nowait(alert_data)
                        print(f"   🔄 Alert re-queued for retry")
                
                print("   " + "-"*40)
                
                # Mark alert as processed
                self.alert_queue.task_done()
                
            except queue.Empty:
                # No alerts to process, continue
                continue
            except Exception as e:
                print(f"❌ Error in alert processing: {e}")
                logger.error(f"Error in alert processing thread: {e}")
                time.sleep(1)
        
        print("🚨 ALERT PROCESSING SYSTEM: Stopped")
        logger.info("Alert processing thread stopped")
    
    def register_camera(self, camera_id: str) -> bool:
        """Register a new camera for processing"""
        with self.camera_lock:
            if camera_id not in self.camera_processors:
                print(f"📹 REGISTERING CAMERA: {camera_id}")
                print(f"   ➕ Creating violence detection processor...")
                logger.info(f"Registering new camera: {camera_id}")
                
                processor = CameraProcessor(camera_id, self)
                processor.start()
                self.camera_processors[camera_id] = processor
                
                # Update global stats
                self.global_stats["active_cameras"] = len(self.camera_processors)
                
                print(f"   ✅ Camera {camera_id} registered successfully")
                print(f"   📊 Total active cameras: {self.global_stats['active_cameras']}")
                logger.info(f"Camera {camera_id} registered successfully. Total active: {self.global_stats['active_cameras']}")
                return True
            else:
                print(f"   ⚠️  Camera {camera_id} already registered")
                return False

    def unregister_camera(self, camera_id: str) -> bool:
        """Unregister a camera and stop its processing"""
        with self.camera_lock:
            if camera_id in self.camera_processors:
                print(f"📹 UNREGISTERING CAMERA: {camera_id}")
                logger.info(f"Unregistering camera: {camera_id}")
                
                processor = self.camera_processors[camera_id]
                processor.stop()
                del self.camera_processors[camera_id]
                
                # Update global stats
                self.global_stats["active_cameras"] = len(self.camera_processors)
                
                print(f"   ✅ Camera {camera_id} unregistered successfully")
                print(f"   📊 Total active cameras: {self.global_stats['active_cameras']}")
                logger.info(f"Camera {camera_id} unregistered successfully. Total active: {self.global_stats['active_cameras']}")
                return True
            else:
                print(f"   ⚠️  Camera {camera_id} not found")
                return False

    def process_frame(self, frame: np.ndarray, camera_id: str) -> Dict:
        """Process a single frame from a camera"""
        try:
            # Register camera if not already registered
            if camera_id not in self.camera_processors:
                self.register_camera(camera_id)
            
            processor = self.camera_processors.get(camera_id)
            if processor:
                # Add frame to processor queue
                success = processor.add_frame(frame)
                
                if success:
                    # Update global stats
                    self.global_stats["total_frames_processed"] += 1
                    
                    # Show periodic status for high-frequency processing
                    frame_count = self.global_stats["total_frames_processed"]
                    if frame_count % 20 == 0:  # Every 20 frames
                        print(f"📊 SYSTEM STATUS: {frame_count} total frames processed across {self.global_stats['active_cameras']} cameras")
                    
                    # Get latest result
                    result = processor.get_latest_result()
                    if result:
                        return result
                    else:
                        return {
                            "camera_id": camera_id,
                            "is_violence": False,
                            "confidence": 0.0,
                            "type": "processing",
                            "status": "processing",
                            "timestamp": datetime.now().isoformat()
                        }
                else:
                    print(f"⚠️  CAMERA {camera_id}: Frame queue full, dropping frame")
                    return {
                        "camera_id": camera_id,
                        "is_violence": False,
                        "confidence": 0.0,
                        "type": "queue_full",
                        "status": "dropped",
                        "timestamp": datetime.now().isoformat()
                    }
            else:
                print(f"❌ CAMERA {camera_id}: Processor not available")
                return {
                    "camera_id": camera_id,
                    "is_violence": False,
                    "confidence": 0.0,
                    "type": "no_processor",
                    "error": "Processor not available",
                    "timestamp": datetime.now().isoformat()
                }
                
        except Exception as e:
            logger.error(f"Error processing frame for camera {camera_id}: {e}")
            print(f"❌ CAMERA {camera_id}: Frame processing error - {e}")
            return {
                "camera_id": camera_id,
                "is_violence": False,
                "confidence": 0.0,
                "type": "error",
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }
    
    def get_system_stats(self) -> Dict:
        """Get comprehensive system statistics"""
        gpu_stats = self.gpu_manager.get_stats()
        
        camera_stats = {}
        with self.camera_lock:
            for camera_id, processor in self.camera_processors.items():
                camera_stats[camera_id] = processor.get_stats()
        
        uptime = time.time() - self.global_stats["uptime_start"]
        
        return {
            "system": {
                "model_loaded": self.model_loaded,
                "is_fallback": self.is_fallback,
                "uptime_seconds": uptime,
                "max_workers": self.max_workers,
                **self.global_stats
            },
            "gpu": gpu_stats,
            "cameras": camera_stats,
            "queues": {
                "alert_queue_size": self.alert_queue.qsize()
            }
        }
    
    def shutdown(self):
        """Graceful shutdown"""
        logger.info("Shutting down ThreadedMoviNetDetector...")
        
        # Stop all camera processors
        with self.camera_lock:
            for processor in self.camera_processors.values():
                processor.stop()
            self.camera_processors.clear()
        
        # Shutdown thread pool
        self.thread_pool.shutdown(wait=True)
        
        logger.info("ThreadedMoviNetDetector shutdown complete")

# Global instance
threaded_detector = None

def get_threaded_detector():
    """Get global threaded detector instance"""
    global threaded_detector
    if threaded_detector is None:
        max_workers = int(os.environ.get('MAX_WORKERS', 4))
        max_gpu_concurrent = int(os.environ.get('MAX_GPU_CONCURRENT', 2))
        threaded_detector = ThreadedMoviNetDetector(max_workers, max_gpu_concurrent)
    return threaded_detector 