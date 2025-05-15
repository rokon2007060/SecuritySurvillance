#!/bin/bash

# Security Surveillance System Startup Script
# This script properly starts all components of the system

echo "=== Security Surveillance System Startup ==="
echo "Starting all services..."

# Activate virtual environment if it exists
if [ -d "./venv" ]; then
  echo "Activating Python virtual environment..."
  source ./venv/bin/activate
fi

# Start ML service in background
echo "Starting ML service on port 5001..."
cd ml_service
gunicorn --bind 0.0.0.0:5001 wsgi:app &
ML_PID=$!
cd ..
echo "ML service started with PID: $ML_PID"

# Wait for ML service to initialize
echo "Waiting for ML service to initialize..."
sleep 5

# Start backend server in background
echo "Starting backend service on port 5000..."
cd backend
node server.js &
BACKEND_PID=$!
cd ..
echo "Backend server started with PID: $BACKEND_PID"

# Wait for backend to initialize
echo "Waiting for backend server to initialize..."
sleep 5

# Start frontend development server
echo "Starting frontend development server..."
cd frontend
npm start

# The script will wait here until the frontend server is terminated

# When frontend is terminated, clean up other processes
echo "Shutting down services..."
kill $BACKEND_PID
kill $ML_PID

echo "All services terminated." 