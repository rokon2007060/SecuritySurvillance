#!/usr/bin/env python3
"""
Test script for the multi-threaded MoviNet A2 violence detection system
Tests multiple camera streams with concurrent processing
"""

import sys
import os
import threading
import time
import cv2
import numpy as np
import json
import websocket
import base64
import logging
from datetime import datetime
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed
import queue

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ThreadedSystemTest')

class CameraSimulator:
    """Simulates a camera stream for testing"""
    
    def __init__(self, camera_id: str, frame_rate: float = 5.0):
        self.camera_id = camera_id
        self.frame_rate = frame_rate
        self.is_running = False
        self.frame_count = 0
        self.test_frames = []
        
        # Generate test frames (different colors for different cameras)
        self._generate_test_frames()
    
    def _generate_test_frames(self):
        """Generate colored test frames for this camera"""
        colors = {
            "camera_1": (255, 0, 0),    # Red
            "camera_2": (0, 255, 0),    # Green
            "camera_3": (0, 0, 255),    # Blue
            "camera_4": (255, 255, 0),  # Yellow
            "camera_5": (255, 0, 255),  # Magenta
        }
        
        color = colors.get(self.camera_id, (128, 128, 128))
        
        # Create 20 test frames with some variation
        for i in range(20):
            frame = np.zeros((480, 640, 3), dtype=np.uint8)
            frame[:] = color
            
            # Add some motion (moving circle)
            center_x = int(320 + 100 * np.sin(i * 0.3))
            center_y = int(240 + 50 * np.cos(i * 0.3))
            cv2.circle(frame, (center_x, center_y), 30, (255, 255, 255), -1)
            
            # Add camera ID text
            cv2.putText(frame, f"{self.camera_id} - Frame {i+1}", 
                       (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
            
            self.test_frames.append(frame)
    
    def get_frame(self):
        """Get the next frame"""
        frame = self.test_frames[self.frame_count % len(self.test_frames)]
        self.frame_count += 1
        return frame.copy()

class WebSocketTester:
    """Tests WebSocket connection to ML service"""
    
    def __init__(self, url="ws://localhost:5002"):
        self.url = url
        self.ws = None
        self.connected = False
        self.messages_received = 0
        self.anomalies_detected = 0
        self.message_queue = queue.Queue()
        
    def connect(self):
        """Connect to WebSocket"""
        try:
            self.ws = websocket.WebSocketApp(
                self.url,
                on_open=self.on_open,
                on_message=self.on_message,
                on_error=self.on_error,
                on_close=self.on_close
            )
            
            # Run in background thread
            ws_thread = threading.Thread(target=self.ws.run_forever, daemon=True)
            ws_thread.start()
            
            # Wait for connection
            time.sleep(2)
            return self.connected
            
        except Exception as e:
            logger.error(f"WebSocket connection failed: {e}")
            return False
    
    def on_open(self, ws):
        logger.info("WebSocket connected")
        self.connected = True
    
    def on_message(self, ws, message):
        try:
            data = json.loads(message)
            self.messages_received += 1
            
            if data.get("type") == "anomaly_detected":
                self.anomalies_detected += 1
                logger.info(f"🚨 ANOMALY DETECTED: {data}")
            
            self.message_queue.put(data)
            
        except Exception as e:
            logger.error(f"Error processing WebSocket message: {e}")
    
    def on_error(self, ws, error):
        logger.error(f"WebSocket error: {error}")
    
    def on_close(self, ws, close_status_code, close_msg):
        logger.info("WebSocket connection closed")
        self.connected = False
    
    def send_camera_info(self, camera_id: str):
        """Send camera information"""
        if self.connected:
            message = {
                "type": "camera_info",
                "cameraId": camera_id,
                "cameraName": f"Test {camera_id}",
                "cameraLocation": f"Test Location {camera_id}",
                "timestamp": datetime.now().isoformat()
            }
            self.ws.send(json.dumps(message))
    
    def send_frame(self, camera_id: str, frame: np.ndarray):
        """Send frame to ML service"""
        if self.connected:
            # Encode frame as base64
            _, buffer = cv2.imencode('.jpg', frame)
            frame_base64 = f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"
            
            message = {
                "type": "frame",
                "cameraId": camera_id,
                "frame": frame_base64,
                "timestamp": datetime.now().isoformat()
            }
            self.ws.send(json.dumps(message))

def test_rest_api():
    """Test REST API endpoints"""
    logger.info("Testing REST API endpoints...")
    
    base_url = "http://localhost:5001"
    headers = {"x-auth-token": "1122"}
    
    test_results = {}
    
    # Test health endpoint
    try:
        response = requests.get(f"{base_url}/health", timeout=5)
        test_results["health"] = {
            "status": response.status_code,
            "data": response.json() if response.status_code == 200 else None
        }
        logger.info(f"Health check: {response.status_code}")
    except Exception as e:
        test_results["health"] = {"error": str(e)}
        logger.error(f"Health check failed: {e}")
    
    # Test stats endpoint
    try:
        response = requests.get(f"{base_url}/stats", headers=headers, timeout=5)
        test_results["stats"] = {
            "status": response.status_code,
            "data": response.json() if response.status_code == 200 else None
        }
        logger.info(f"Stats endpoint: {response.status_code}")
    except Exception as e:
        test_results["stats"] = {"error": str(e)}
        logger.error(f"Stats endpoint failed: {e}")
    
    # Test video test endpoint
    try:
        response = requests.get(f"{base_url}/test-video?deterministic=true", timeout=10)
        test_results["test_video"] = {
            "status": response.status_code,
            "data": response.json() if response.status_code == 200 else None
        }
        logger.info(f"Test video endpoint: {response.status_code}")
    except Exception as e:
        test_results["test_video"] = {"error": str(e)}
        logger.error(f"Test video endpoint failed: {e}")
    
    return test_results

def test_camera_stream(camera_id: str, duration: int = 30):
    """Test a single camera stream"""
    logger.info(f"Starting camera stream test for {camera_id}")
    
    # Create camera simulator
    camera = CameraSimulator(camera_id)
    
    # Connect to WebSocket
    ws_tester = WebSocketTester()
    
    if not ws_tester.connect():
        logger.error(f"Failed to connect WebSocket for {camera_id}")
        return {"error": "WebSocket connection failed"}
    
    # Send camera info
    ws_tester.send_camera_info(camera_id)
    time.sleep(1)
    
    # Send frames
    start_time = time.time()
    frames_sent = 0
    
    logger.info(f"Sending frames for {camera_id} for {duration} seconds...")
    
    while time.time() - start_time < duration:
        frame = camera.get_frame()
        ws_tester.send_frame(camera_id, frame)
        frames_sent += 1
        
        time.sleep(1.0 / camera.frame_rate)  # Control frame rate
    
    # Wait a bit for final messages
    time.sleep(2)
    
    results = {
        "camera_id": camera_id,
        "duration": duration,
        "frames_sent": frames_sent,
        "messages_received": ws_tester.messages_received,
        "anomalies_detected": ws_tester.anomalies_detected,
        "avg_fps": frames_sent / duration
    }
    
    logger.info(f"Camera {camera_id} test completed: {results}")
    return results

def test_multiple_cameras_concurrent(camera_count: int = 3, duration: int = 30):
    """Test multiple cameras concurrently"""
    logger.info(f"Testing {camera_count} cameras concurrently for {duration} seconds")
    
    camera_ids = [f"camera_{i+1}" for i in range(camera_count)]
    
    # Run camera tests in parallel
    with ThreadPoolExecutor(max_workers=camera_count) as executor:
        futures = [
            executor.submit(test_camera_stream, camera_id, duration)
            for camera_id in camera_ids
        ]
        
        results = []
        for future in as_completed(futures):
            try:
                result = future.result()
                results.append(result)
            except Exception as e:
                logger.error(f"Camera test failed: {e}")
                results.append({"error": str(e)})
    
    return results

def test_system_performance():
    """Test system performance metrics"""
    logger.info("Testing system performance...")
    
    headers = {"x-auth-token": "1122"}
    
    try:
        # Get initial stats
        response = requests.get("http://localhost:5001/stats", headers=headers, timeout=5)
        if response.status_code == 200:
            initial_stats = response.json()
            logger.info("Initial system stats:")
            logger.info(json.dumps(initial_stats, indent=2))
        
        # Run concurrent camera test
        results = test_multiple_cameras_concurrent(camera_count=3, duration=20)
        
        # Get final stats
        time.sleep(2)
        response = requests.get("http://localhost:5001/stats", headers=headers, timeout=5)
        if response.status_code == 200:
            final_stats = response.json()
            logger.info("Final system stats:")
            logger.info(json.dumps(final_stats, indent=2))
        
        # Get performance metrics
        response = requests.get("http://localhost:5001/performance", headers=headers, timeout=5)
        if response.status_code == 200:
            performance = response.json()
            logger.info("Performance metrics:")
            logger.info(json.dumps(performance, indent=2))
        
        return {
            "camera_results": results,
            "initial_stats": initial_stats if 'initial_stats' in locals() else None,
            "final_stats": final_stats if 'final_stats' in locals() else None,
            "performance": performance if 'performance' in locals() else None
        }
        
    except Exception as e:
        logger.error(f"Performance test failed: {e}")
        return {"error": str(e)}

def main():
    """Main test function"""
    logger.info("🚀 Starting Multi-threaded MoviNet A2 System Tests")
    logger.info("=" * 80)
    
    # Test 1: REST API
    logger.info("📡 Test 1: REST API Endpoints")
    api_results = test_rest_api()
    
    print("\n📊 REST API Test Results:")
    for endpoint, result in api_results.items():
        status = result.get("status", "error")
        print(f"  {endpoint}: {'✅' if status == 200 else '❌'} ({status})")
    
    # Test 2: Single camera WebSocket
    logger.info("\n📹 Test 2: Single Camera WebSocket")
    single_result = test_camera_stream("test_camera", duration=15)
    
    print(f"\n📊 Single Camera Test Results:")
    if "error" not in single_result:
        print(f"  Frames sent: {single_result['frames_sent']}")
        print(f"  Messages received: {single_result['messages_received']}")
        print(f"  Anomalies detected: {single_result['anomalies_detected']}")
        print(f"  Average FPS: {single_result['avg_fps']:.2f}")
    else:
        print(f"  ❌ Error: {single_result['error']}")
    
    # Test 3: Multiple cameras concurrent
    logger.info("\n🎬 Test 3: Multiple Cameras Concurrent")
    performance_results = test_system_performance()
    
    print(f"\n📊 Multi-Camera Test Results:")
    if "error" not in performance_results:
        camera_results = performance_results.get("camera_results", [])
        successful_cameras = [r for r in camera_results if "error" not in r]
        
        print(f"  Cameras tested: {len(camera_results)}")
        print(f"  Successful: {len(successful_cameras)}")
        
        if successful_cameras:
            total_frames = sum(r["frames_sent"] for r in successful_cameras)
            total_messages = sum(r["messages_received"] for r in successful_cameras)
            total_anomalies = sum(r["anomalies_detected"] for r in successful_cameras)
            
            print(f"  Total frames sent: {total_frames}")
            print(f"  Total messages received: {total_messages}")
            print(f"  Total anomalies detected: {total_anomalies}")
            
        # Show performance metrics
        performance = performance_results.get("performance")
        if performance:
            print(f"\n🔧 Performance Metrics:")
            print(f"  Average FPS: {performance.get('average_fps', 0):.2f}")
            print(f"  GPU Utilization: {performance.get('gpu_utilization', {}).get('utilization_percent', 0):.1f}%")
            print(f"  Detection Rate: {performance.get('detection_rate', 0):.2f}%")
    else:
        print(f"  ❌ Error: {performance_results['error']}")
    
    logger.info("\n✅ All tests completed!")
    logger.info("=" * 80)
    
    # Summary
    print(f"\n🎯 Test Summary:")
    print(f"  REST API: {'✅' if all(r.get('status') == 200 for r in api_results.values() if 'status' in r) else '❌'}")
    print(f"  Single Camera: {'✅' if 'error' not in single_result else '❌'}")
    print(f"  Multi-Camera: {'✅' if 'error' not in performance_results else '❌'}")
    
    print(f"\n📖 Next Steps:")
    print(f"  1. Check ML service logs: ml_service/logs/")
    print(f"  2. Monitor GPU usage: nvidia-smi")
    print(f"  3. View system stats: curl -H 'x-auth-token: 1122' http://localhost:5001/stats")
    print(f"  4. Test frontend integration with WebcamProcessor component")

if __name__ == "__main__":
    main() 