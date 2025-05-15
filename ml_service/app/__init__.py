from flask import Flask
from flask_cors import CORS
import os
import logging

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
    logger.info(f"Starting ML service with model path: {app.config['ML_MODEL_PATH']}")
    
    # Register blueprints
    from app.routes import main
    app.register_blueprint(main)
    
    return app
