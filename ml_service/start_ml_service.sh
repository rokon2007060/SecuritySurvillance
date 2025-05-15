#!/bin/bash

# Create necessary directories
mkdir -p resources/learning_data
mkdir -p resources/zone_data
mkdir -p models

# Check for model file
if [ ! -f "models/anomaly_model.h5" ]; then
    echo "Warning: Model file not found. Make sure to place model files in the models directory."
fi

# Set environment variables if needed
export ML_MODEL_PATH="$(pwd)/models"
export PYTHONPATH="$(pwd):$PYTHONPATH"
export JWT_SECRET="${JWT_SECRET:-default_security_key_do_not_use_in_production}"
export ML_API_KEY="${ML_API_KEY:-test_api_key}"

# Ensure resources directory has proper permissions
chmod -R 755 resources

# Find Python executable (using system Python if virtual environment not active)
if [ -z "$VIRTUAL_ENV" ] && [ -d "venv" ]; then
    PYTHON="venv/bin/python"
else
    PYTHON="python"
fi

# Start the service
echo "Starting ML Service with $PYTHON"
if [ "$1" == "production" ]; then
    echo "Running in production mode"
    gunicorn --worker-class eventlet -w 1 -b 0.0.0.0:5001 wsgi:app
else
    echo "Running in development mode"
    FLASK_ENV=development FLASK_APP=wsgi.py $PYTHON -m flask run --host=0.0.0.0 --port=5001
fi 