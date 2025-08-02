from flask import Flask
from flask_cors import CORS
import os
import logging
import threading

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ML_Service')

def create_app():
    app = Flask(__name__)
    
    # Enable CORS
    CORS(app)
    
    # Configure from environment variables if available
    app.config['ML_MODEL_PATH'] = os.environ.get('ML_MODEL_PATH', os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models'))
    
    # Log startup information
    logger.info(f"Starting Multi-threaded ML service with model path: {app.config['ML_MODEL_PATH']}")
    
    # Initialize the threaded detector (this will start background model loading)
    from .services.threaded_movinet_detector import get_threaded_detector
    detector = get_threaded_detector()
    logger.info("Threaded MoviNet Stream detector initialized")
    
    # Start WebSocket server in background thread
    websocket_port = int(os.environ.get('WS_PORT', 5002))
    
    def start_websocket_service():
        try:
            from .websocket_service import run_websocket_server_threaded
            run_websocket_server_threaded(websocket_port)
            logger.info(f"WebSocket service started on port {websocket_port}")
        except Exception as e:
            logger.error(f"Failed to start WebSocket service: {e}")
    
    # Start WebSocket in separate thread
    ws_thread = threading.Thread(target=start_websocket_service, daemon=True)
    ws_thread.start()
    
    # Register blueprints
    from .routes import main
    app.register_blueprint(main)
    
    logger.info("Multi-threaded ML service initialization complete")
    
    return app
