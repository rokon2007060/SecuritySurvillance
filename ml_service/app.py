from app import create_app
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, 
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger('ML_Service_Main')

app = create_app()

if __name__ == '__main__':
    logger.info("Starting ML service in development mode")
    app.run(host='0.0.0.0', port=5001, debug=True) 