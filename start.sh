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
echo "Starting backend server..."
cd backend && npm start > ../backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend started with PID: $BACKEND_PID"

# Wait for backend to start
echo "Waiting for backend to initialize (5 seconds)..."
sleep 5

# Start frontend development server
echo "Starting frontend server..."
cd frontend && npm start > ../frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend started with PID: $FRONTEND_PID"

echo "All services started. Use the following commands to view logs:"
echo "tail -f backend.log - for backend logs"
echo "tail -f frontend.log - for frontend logs"
echo "tail -f ml_service.log - for ML service logs"

echo "Press Ctrl+C to stop all services"
wait

# When frontend is terminated, clean up other processes
echo "Shutting down services..."
kill $BACKEND_PID
kill $ML_PID

echo "All services terminated." 