#!/usr/bin/env python3
"""
Test script for MoviNet A2 Violence Detection Service
"""

import requests
import json
import base64
import cv2
import numpy as np
import time
import os
from datetime import datetime

class MoviNetTestSuite:
    def __init__(self, base_url="http://localhost:5001", api_key="1122"):
        self.base_url = base_url
        self.api_key = api_key
        self.headers = {
            'Content-Type': 'application/json',
            'x-auth-token': api_key
        }
        
    def create_test_frame(self, width=640, height=480, add_noise=True):
        """Create a test frame with random data"""
        if add_noise:
            # Create a frame with some random noise to simulate real video
            frame = np.random.randint(0, 256, (height, width, 3), dtype=np.uint8)
        else:
            # Create a simple solid color frame
            frame = np.zeros((height, width, 3), dtype=np.uint8)
            frame[:, :] = [100, 150, 200]  # Light blue
            
        return frame
        
    def frame_to_base64(self, frame):
        """Convert frame to base64 string"""
        _, buffer = cv2.imencode('.jpg', frame)
        img_str = base64.b64encode(buffer).decode('utf-8')
        return f"data:image/jpeg;base64,{img_str}"
        
    def test_health_check(self):
        """Test health check endpoint"""
        print("Testing health check...")
        try:
            response = requests.get(f"{self.base_url}/health", timeout=10)
            if response.status_code == 200:
                data = response.json()
                print(f"✓ Health check passed: {data.get('status')}")
                print(f"  Model: {data.get('model_info')}")
                print(f"  Model loaded: {data.get('model_loaded')}")
                print(f"  Supported types: {data.get('supported_anomaly_types')}")
                return True
            else:
                print(f"✗ Health check failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"✗ Health check error: {e}")
            return False
            
    def test_single_frame_detection(self):
        """Test single frame detection endpoint"""
        print("\nTesting single frame detection...")
        try:
            frame = self.create_test_frame()
            frame_data = self.frame_to_base64(frame)
            
            payload = {
                "frame": frame_data,
                "camera_id": "test_camera_1"
            }
            
            response = requests.post(
                f"{self.base_url}/detect",
                json=payload,
                headers=self.headers,
                timeout=30
            )
            
            if response.status_code == 200:
                data = response.json()
                print(f"✓ Single frame detection passed")
                print(f"  Is anomaly: {data.get('is_anomaly')}")
                print(f"  Confidence: {data.get('confidence')}")
                print(f"  Type: {data.get('type')}")
                print(f"  Severity: {data.get('severity_level')}")
                return True
            else:
                print(f"✗ Single frame detection failed: {response.status_code}")
                print(f"  Response: {response.text}")
                return False
                
        except Exception as e:
            print(f"✗ Single frame detection error: {e}")
            return False
            
    def test_batch_detection(self):
        """Test batch frame detection endpoint"""
        print("\nTesting batch frame detection...")
        try:
            # Create 16 test frames
            frames = []
            for i in range(16):
                frame = self.create_test_frame(add_noise=True)
                frames.append(self.frame_to_base64(frame))
            
            payload = {
                "frames": frames,
                "camera_id": "test_camera_batch"
            }
            
            response = requests.post(
                f"{self.base_url}/detect-batch",
                json=payload,
                headers=self.headers,
                timeout=60
            )
            
            if response.status_code == 200:
                data = response.json()
                print(f"✓ Batch detection passed")
                print(f"  Is anomaly: {data.get('is_anomaly')}")
                print(f"  Confidence: {data.get('confidence')}")
                print(f"  Type: {data.get('type')}")
                print(f"  Severity: {data.get('severity_level')}")
                print(f"  Event type: {data.get('event_type')}")
                return True
            else:
                print(f"✗ Batch detection failed: {response.status_code}")
                print(f"  Response: {response.text}")
                return False
                
        except Exception as e:
            print(f"✗ Batch detection error: {e}")
            return False
            
    def test_video_test_endpoint(self):
        """Test the test video endpoint"""
        print("\nTesting video test endpoint...")
        try:
            response = requests.get(
                f"{self.base_url}/test-video?deterministic=true",
                timeout=30
            )
            
            if response.status_code == 200:
                data = response.json()
                print(f"✓ Video test passed")
                print(f"  Frames processed: {data.get('frames_processed')}")
                print(f"  Anomaly detected: {data.get('anomaly_detected')}")
                print(f"  Results count: {len(data.get('results', []))}")
                return True
            else:
                print(f"✗ Video test failed: {response.status_code}")
                print(f"  Response: {response.text}")
                return False
                
        except Exception as e:
            print(f"✗ Video test error: {e}")
            return False
            
    def test_threshold_management(self):
        """Test threshold get/set endpoints"""
        print("\nTesting threshold management...")
        try:
            # Test GET threshold
            response = requests.get(
                f"{self.base_url}/threshold",
                headers=self.headers,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                original_threshold = data.get('threshold')
                print(f"✓ Get threshold passed: {original_threshold}")
                
                # Test SET threshold
                new_threshold = 0.7
                response = requests.post(
                    f"{self.base_url}/threshold",
                    json={"threshold": new_threshold},
                    headers=self.headers,
                    timeout=10
                )
                
                if response.status_code == 200:
                    data = response.json()
                    print(f"✓ Set threshold passed: {data.get('threshold')}")
                    
                    # Reset to original threshold
                    requests.post(
                        f"{self.base_url}/threshold",
                        json={"threshold": original_threshold},
                        headers=self.headers,
                        timeout=10
                    )
                    
                    return True
                else:
                    print(f"✗ Set threshold failed: {response.status_code}")
                    return False
            else:
                print(f"✗ Get threshold failed: {response.status_code}")
                return False
                
        except Exception as e:
            print(f"✗ Threshold management error: {e}")
            return False
            
    def test_supported_anomalies(self):
        """Test supported anomalies endpoint"""
        print("\nTesting supported anomalies...")
        try:
            response = requests.get(
                f"{self.base_url}/supported-anomalies",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                print(f"✓ Supported anomalies passed")
                print(f"  Model type: {data.get('model_type')}")
                print(f"  Anomaly types: {data.get('supported_anomalies')}")
                return True
            else:
                print(f"✗ Supported anomalies failed: {response.status_code}")
                return False
                
        except Exception as e:
            print(f"✗ Supported anomalies error: {e}")
            return False
            
    def test_performance(self):
        """Test performance with multiple requests"""
        print("\nTesting performance...")
        try:
            frame = self.create_test_frame()
            frame_data = self.frame_to_base64(frame)
            
            payload = {
                "frame": frame_data,
                "camera_id": "test_camera_perf"
            }
            
            num_requests = 5
            start_time = time.time()
            
            for i in range(num_requests):
                response = requests.post(
                    f"{self.base_url}/detect",
                    json=payload,
                    headers=self.headers,
                    timeout=30
                )
                
                if response.status_code != 200:
                    print(f"✗ Performance test failed at request {i+1}")
                    return False
                    
            end_time = time.time()
            total_time = end_time - start_time
            avg_time = total_time / num_requests
            
            print(f"✓ Performance test passed")
            print(f"  {num_requests} requests in {total_time:.2f}s")
            print(f"  Average time per request: {avg_time:.2f}s")
            return True
            
        except Exception as e:
            print(f"✗ Performance test error: {e}")
            return False
            
    def run_all_tests(self):
        """Run all tests and report results"""
        print("=" * 50)
        print("MoviNet A2 Violence Detection Service Test Suite")
        print("=" * 50)
        print(f"Testing service at: {self.base_url}")
        print(f"API Key: {self.api_key}")
        print(f"Test started at: {datetime.now()}")
        print()
        
        tests = [
            ("Health Check", self.test_health_check),
            ("Single Frame Detection", self.test_single_frame_detection),
            ("Batch Detection", self.test_batch_detection),
            ("Video Test Endpoint", self.test_video_test_endpoint),
            ("Threshold Management", self.test_threshold_management),
            ("Supported Anomalies", self.test_supported_anomalies),
            ("Performance", self.test_performance),
        ]
        
        results = []
        for test_name, test_func in tests:
            try:
                result = test_func()
                results.append((test_name, result))
            except Exception as e:
                print(f"✗ {test_name} failed with exception: {e}")
                results.append((test_name, False))
        
        # Summary
        print("\n" + "=" * 50)
        print("TEST SUMMARY")
        print("=" * 50)
        
        passed = sum(1 for _, result in results if result)
        total = len(results)
        
        for test_name, result in results:
            status = "PASS" if result else "FAIL"
            print(f"{test_name}: {status}")
            
        print(f"\nTotal: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 All tests passed! Service is working correctly.")
        else:
            print("⚠️  Some tests failed. Please check the service configuration.")
            
        return passed == total

if __name__ == "__main__":
    # Check if service URL is provided
    import sys
    
    base_url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5001"
    api_key = sys.argv[2] if len(sys.argv) > 2 else "1122"
    
    # Create and run test suite
    test_suite = MoviNetTestSuite(base_url, api_key)
    success = test_suite.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1) 