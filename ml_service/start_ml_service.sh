#!/bin/bash

# MoviNet A2 Violence Detection Service Startup Script

echo "Starting MoviNet A2 Violence Detection Service..."

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is not installed or not in PATH"
    exit 1
fi

# Check if pip is available
if ! command -v pip3 &> /dev/null; then
    echo "Error: pip3 is not installed or not in PATH"
    exit 1
fi

# Set environment variables
export PYTHONPATH="${PYTHONPATH}:$(pwd)"
export TF_CPP_MIN_LOG_LEVEL=2

# Create logs directory if it doesn't exist
mkdir -p logs

# Check if virtual environment exists
if [ ! -d "venv_ml" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv_ml
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv_ml/bin/activate

# Install/update dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

# Create models directory if it doesn't exist
mkdir -p models

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "Warning: .env file not found. Creating default configuration..."
    cat > .env << EOF
# ML Service Configuration
ML_SERVICE_PORT=5001
TF_CPP_MIN_LOG_LEVEL=2

# Security
JWT_SECRET=5763b8521c10068ba74ad1ce6968585df8ec0502b4f0c1da0c2be9e7ef783354
ML_API_KEY=1122

# Backend Integration
BACKEND_URL=http://localhost:5000

# Model Configuration
ML_MODEL_PATH=./models

# Video Processing
MAX_FRAME_RATE=15
DETECTION_INTERVAL=3
CONFIDENCE_THRESHOLD=0.65

# Logging
LOG_LEVEL=info
EOF
    echo "Default .env file created. Please review and update the configuration."
fi

# Load environment variables
source .env

# Start the service
echo "Starting MoviNet A2 Violence Detection Service on port ${ML_SERVICE_PORT:-5001}..."
python app.py 