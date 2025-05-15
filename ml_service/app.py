import os
from app import create_app
from dotenv import load_dotenv
import logging

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("ml_service.log"),
        logging.StreamHandler()
    ]
)

# Create Flask app
app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("ML_SERVICE_PORT", 5001))
    app.run(host="0.0.0.0", port=port) 