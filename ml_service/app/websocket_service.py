"""
WebSocket service for real-time video frame processing
Handles multiple camera streams with efficient frame buffering
"""

import asyncio
import websockets
import json
import base64
import cv2
import numpy as np
import logging
import time
from datetime import datetime
from threading import Thread
import queue
from typing import Dict, Set
import uuid

from .services.threaded_movinet_detector import get_threaded_detector

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('WebSocketService')

class WebSocketManager:
    """Manages WebSocket connections and frame processing"""
    
    def __init__(self, port=5002):
        self.port = port
        self.detector = get_threaded_detector()
        
        # Connection management
        self.connections: Dict[str, websockets.WebSocketServerProtocol] = {}
        self.camera_connections: Dict[str, Set[str]] = {}  # camera_id -> set of connection_ids
        
        # Message queues for outbound messages
        self.outbound_queues: Dict[str, queue.Queue] = {}
        
        # Statistics
        self.stats = {
            "total_connections": 0,
            "active_connections": 0,
            "frames_received": 0,
            "results_sent": 0,
            "start_time": time.time()
        }
        
        logger.info(f"WebSocket manager initialized on port {port}")
    
    async def register_connection(self, websocket, path):
        """Register a new WebSocket connection"""
        connection_id = str(uuid.uuid4())
        
        self.connections[connection_id] = websocket
        self.outbound_queues[connection_id] = queue.Queue(maxsize=50)
        self.stats["total_connections"] += 1
        self.stats["active_connections"] += 1
        
        logger.info(f"New WebSocket connection registered: {connection_id}")
        
        # Start outbound message handler for this connection
        asyncio.create_task(self._handle_outbound_messages(connection_id))
        
        try:
            # Send welcome message
            await self._send_message(connection_id, {
                "type": "connected",
                "connection_id": connection_id,
                "timestamp": datetime.now().isoformat(),
                "status": "ready"
            })
            
            # Handle incoming messages
            async for message in websocket:
                await self._handle_message(connection_id, message)
                
        except websockets.exceptions.ConnectionClosed:
            logger.info(f"WebSocket connection closed: {connection_id}")
        except Exception as e:
            logger.error(f"Error in WebSocket connection {connection_id}: {e}")
        finally:
            await self._unregister_connection(connection_id)
    
    async def _unregister_connection(self, connection_id: str):
        """Unregister a WebSocket connection"""
        if connection_id in self.connections:
            # Remove from camera connections
            for camera_id, conn_set in list(self.camera_connections.items()):
                if connection_id in conn_set:
                    conn_set.remove(connection_id)
                    if not conn_set:  # If no more connections for this camera
                        del self.camera_connections[camera_id]
                        # Optionally unregister camera from detector
                        self.detector.unregister_camera(camera_id)
            
            # Clean up connection data
            del self.connections[connection_id]
            if connection_id in self.outbound_queues:
                del self.outbound_queues[connection_id]
            
            self.stats["active_connections"] -= 1
            logger.info(f"WebSocket connection unregistered: {connection_id}")
    
    async def _handle_message(self, connection_id: str, message: str):
        """Handle incoming WebSocket message"""
        try:
            data = json.loads(message)
            message_type = data.get("type")
            
            if message_type == "frame":
                await self._handle_frame_message(connection_id, data)
            elif message_type == "camera_info":
                await self._handle_camera_info(connection_id, data)
            elif message_type == "ping":
                await self._send_message(connection_id, {"type": "pong", "timestamp": datetime.now().isoformat()})
            else:
                logger.warning(f"Unknown message type: {message_type}")
                
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON message from {connection_id}: {e}")
        except Exception as e:
            logger.error(f"Error handling message from {connection_id}: {e}")
    
    async def _handle_camera_info(self, connection_id: str, data: Dict):
        """Handle camera information message"""
        camera_id = data.get("cameraId")
        camera_name = data.get("cameraName", f"Camera {camera_id}")
        camera_location = data.get("cameraLocation", "Unknown")
        
        if camera_id:
            # Associate this connection with the camera
            if camera_id not in self.camera_connections:
                self.camera_connections[camera_id] = set()
            self.camera_connections[camera_id].add(connection_id)
            
            # Register camera with detector
            self.detector.register_camera(camera_id)
            
            logger.info(f"Camera {camera_id} ({camera_name}) registered from connection {connection_id}")
            
            await self._send_message(connection_id, {
                "type": "camera_registered",
                "cameraId": camera_id,
                "cameraName": camera_name,
                "cameraLocation": camera_location,
                "timestamp": datetime.now().isoformat()
            })
    
    async def _handle_frame_message(self, connection_id: str, data: Dict):
        """Handle incoming frame data"""
        try:
            frame_data = data.get("frame")
            camera_id = data.get("cameraId", "default")
            timestamp = data.get("timestamp", datetime.now().isoformat())
            
            if not frame_data:
                await self._send_message(connection_id, {
                    "type": "error",
                    "message": "No frame data provided",
                    "timestamp": datetime.now().isoformat()
                })
                return
            
            # Decode frame
            try:
                frame_bytes = base64.b64decode(frame_data.split(',')[1])
                nparr = np.frombuffer(frame_bytes, np.uint8)
                frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                
                if frame is None:
                    await self._send_message(connection_id, {
                        "type": "error",
                        "message": "Invalid image data",
                        "timestamp": datetime.now().isoformat()
                    })
                    return
                
            except Exception as e:
                await self._send_message(connection_id, {
                    "type": "error",
                    "message": f"Frame decode error: {str(e)}",
                    "timestamp": datetime.now().isoformat()
                })
                return
            
            self.stats["frames_received"] += 1
            
            # Send processing status
            await self._send_message(connection_id, {
                "type": "processing_status",
                "status": "buffering",
                "cameraId": camera_id,
                "timestamp": datetime.now().isoformat()
            })
            
            # Process frame through threaded detector
            result = self.detector.process_frame(frame, camera_id)
            
            # Send processing status
            await self._send_message(connection_id, {
                "type": "processing_status",
                "status": "processing",
                "cameraId": camera_id,
                "timestamp": datetime.now().isoformat()
            })
            
            # If violence detected, send anomaly alert
            if result.get("is_violence"):
                await self._broadcast_anomaly_detection(camera_id, result)
            
            # Send result back to specific connection
            await self._send_message(connection_id, {
                "type": "detection_result",
                "cameraId": camera_id,
                "result": result,
                "timestamp": datetime.now().isoformat()
            })
            
            self.stats["results_sent"] += 1
            
        except Exception as e:
            logger.error(f"Error processing frame from {connection_id}: {e}")
            await self._send_message(connection_id, {
                "type": "error",
                "message": f"Frame processing error: {str(e)}",
                "timestamp": datetime.now().isoformat()
            })
    
    async def _broadcast_anomaly_detection(self, camera_id: str, result: Dict):
        """Broadcast anomaly detection to all relevant connections"""
        anomaly_message = {
            "type": "anomaly_detected",
            "cameraId": camera_id,
            "data": {
                "type": result.get("type", "violence"),
                "confidence": result.get("confidence", 0),
                "severityLevel": result.get("severity", "medium"),
                "eventType": result.get("event_type", "violence"),
                "timestamp": result.get("timestamp", datetime.now().isoformat()),
                "boundingBox": result.get("bounding_box")
            }
        }
        
        # Send to all connections associated with this camera
        if camera_id in self.camera_connections:
            for conn_id in self.camera_connections[camera_id]:
                await self._send_message(conn_id, anomaly_message)
        
        logger.info(f"Broadcasted anomaly detection for camera {camera_id}")
    
    async def _send_message(self, connection_id: str, message: Dict):
        """Send message to a specific connection"""
        if connection_id in self.outbound_queues:
            try:
                self.outbound_queues[connection_id].put_nowait(message)
            except queue.Full:
                logger.warning(f"Outbound queue full for connection {connection_id}")
    
    async def _handle_outbound_messages(self, connection_id: str):
        """Handle outbound messages for a connection"""
        while connection_id in self.connections:
            try:
                # Get message from queue with timeout
                try:
                    message = self.outbound_queues[connection_id].get(timeout=0.1)
                except queue.Empty:
                    await asyncio.sleep(0.01)  # Small delay to prevent busy waiting
                    continue
                
                # Send message
                websocket = self.connections[connection_id]
                await websocket.send(json.dumps(message))
                
                # Mark task as done
                self.outbound_queues[connection_id].task_done()
                
            except websockets.exceptions.ConnectionClosed:
                logger.info(f"Connection {connection_id} closed while sending message")
                break
            except Exception as e:
                logger.error(f"Error sending message to {connection_id}: {e}")
                break
    
    async def broadcast_system_status(self):
        """Broadcast system status to all connections"""
        system_stats = self.detector.get_system_stats()
        
        status_message = {
            "type": "system_status",
            "stats": system_stats,
            "websocket_stats": self.get_websocket_stats(),
            "timestamp": datetime.now().isoformat()
        }
        
        # Send to all connections
        for connection_id in list(self.connections.keys()):
            await self._send_message(connection_id, status_message)
    
    def get_websocket_stats(self) -> Dict:
        """Get WebSocket service statistics"""
        uptime = time.time() - self.stats["start_time"]
        
        return {
            "active_connections": self.stats["active_connections"],
            "total_connections": self.stats["total_connections"],
            "frames_received": self.stats["frames_received"],
            "results_sent": self.stats["results_sent"],
            "active_cameras": len(self.camera_connections),
            "uptime_seconds": uptime,
            "avg_frames_per_second": self.stats["frames_received"] / max(uptime, 1)
        }

# Global WebSocket manager instance
websocket_manager = None

def get_websocket_manager():
    """Get global WebSocket manager instance"""
    global websocket_manager
    if websocket_manager is None:
        websocket_manager = WebSocketManager()
    return websocket_manager

async def start_websocket_server(port=5002):
    """Start the WebSocket server"""
    manager = get_websocket_manager()
    
    async def handler(websocket, path=None):
        """WebSocket connection handler with flexible signature"""
        # Handle both old and new websockets library versions
        if path is None:
            path = getattr(websocket, 'path', '/')
        await manager.register_connection(websocket, path)
    
    logger.info(f"Starting WebSocket server on port {port}")
    
    # Start the server - FIXED: Bind to all interfaces, not just localhost
    server = await websockets.serve(handler, "0.0.0.0", port)
    
    # Start periodic system status broadcast
    async def status_broadcaster():
        while True:
            await asyncio.sleep(30)  # Broadcast every 30 seconds
            try:
                await manager.broadcast_system_status()
            except Exception as e:
                logger.error(f"Error broadcasting system status: {e}")
    
    asyncio.create_task(status_broadcaster())
    
    logger.info(f"WebSocket server started on ws://localhost:{port}")
    
    # Keep the server running
    await server.wait_closed()

def run_websocket_server_threaded(port=5002):
    """Run WebSocket server in a separate thread"""
    def run_server():
        asyncio.run(start_websocket_server(port))
    
    thread = Thread(target=run_server, daemon=True)
    thread.start()
    logger.info(f"WebSocket server thread started on port {port}")
    return thread 