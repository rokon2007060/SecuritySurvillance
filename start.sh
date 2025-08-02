#!/bin/bash

# Security Surveillance System Startup Script
# This script properly starts all components of the system with multi-threaded ML service

echo "=== Security Surveillance System Startup (Multi-threaded) ==="
echo "Starting all services..."

# Activate virtual environment if it exists
if [ -d "./venv" ]; then
  echo "Activating Python virtual environment..."
  source ./venv/bin/activate
  # Export Python path to ensure proper imports
  export PYTHONPATH="${PYTHONPATH}:$(pwd)/ml_service"
fi

# Set environment variables for ML service
echo "Setting up environment for multi-threaded ML service..."
export ML_SERVICE_PORT=5001
export WS_PORT=5002
export BACKEND_URL=http://localhost:5000
export ML_API_KEY=1122
export MAX_WORKERS=4
export MAX_GPU_CONCURRENT=2
export CONFIDENCE_THRESHOLD=0.05
export DETECTION_INTERVAL=1.0
export TF_CPP_MIN_LOG_LEVEL=2

# Create logs directory if it doesn't exist
mkdir -p logs

# Start ML service in background with multi-threading
echo "Starting Multi-threaded ML service..."
echo "  - REST API on port 5001"
echo "  - WebSocket server on port 5002"
echo "  - GPU slots: $MAX_GPU_CONCURRENT"
echo "  - Worker threads: $MAX_WORKERS"
cd ml_service
if [ -f "../venv/bin/activate" ]; then
    source ../venv/bin/activate
fi
python3 -c "from app import create_app; app = create_app(); app.run(host='0.0.0.0', port=5001, debug=False)" > ../logs/ml_service.log 2>&1 &
ML_PID=$!
cd ..
echo "ML service started with PID: $ML_PID"

# Wait for ML service to initialize and load models
echo "Waiting for ML service to initialize (loading MoviNet A2 model)..."
sleep 15

# Check if ML service is responding
echo "Checking ML service health..."
for i in {1..5}; do
  if curl -s http://localhost:5001/health > /dev/null; then
    echo "✅ ML service is healthy"
    break
  else
    echo "Waiting for ML service... (attempt $i/5)"
    sleep 3
  fi
done

# Start backend server in background
echo "Starting backend server..."
cd backend && npm start > ../logs/backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend started with PID: $BACKEND_PID"

# Wait for backend to start
echo "Waiting for backend to initialize..."
sleep 5

# Check if backend is responding
echo "Checking backend health..."
for i in {1..3}; do
  if curl -s http://localhost:5000/api/health > /dev/null; then
    echo "✅ Backend service is healthy"
    break
  else
    echo "Waiting for backend... (attempt $i/3)"
    sleep 2
  fi
done

# Start frontend development server
echo "Starting frontend server..."
cd frontend && npm start > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend started with PID: $FRONTEND_PID"

echo ""
echo "🚀 All services started successfully!"
echo ""
echo "📊 Service Status:"
echo "  🤖 ML Service (Multi-threaded): http://localhost:5001/health"
echo "  🔌 WebSocket Service: ws://localhost:5002"
echo "  🗄️  Backend API: http://localhost:5000"
echo "  🌐 Frontend: http://localhost:3000"
echo ""
echo "📈 Monitoring Commands:"
echo "  • ML Service stats: curl -H 'x-auth-token: 1122' http://localhost:5001/stats"
echo "  • ML Performance: curl -H 'x-auth-token: 1122' http://localhost:5001/performance"
echo "  • Test violence detection: curl http://localhost:5001/test-video?deterministic=true"
echo ""
echo "📋 Log Files:"
echo "  • ML Service: tail -f logs/ml_service.log"
echo "  • Backend: tail -f logs/backend.log"
echo "  • Frontend: tail -f logs/frontend.log"
echo ""
echo "🧪 Testing:"
echo "  • Run multi-threaded tests: python ml_service/test_threaded_system.py"
echo ""
echo "Press Ctrl+C to stop all services"

# Function to cleanup on exit
cleanup() {
  echo ""
  echo "🛑 Shutting down services..."
  
  echo "Stopping frontend..."
  kill $FRONTEND_PID 2>/dev/null
  
  echo "Stopping backend..."
  kill $BACKEND_PID 2>/dev/null
  
  echo "Stopping ML service..."
  kill $ML_PID 2>/dev/null
  
  # Wait a bit for graceful shutdown
  sleep 2
  
  # Force kill if still running
  kill -9 $FRONTEND_PID $BACKEND_PID $ML_PID 2>/dev/null
  
  echo "✅ All services terminated."
  exit 0
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM

# Wait for any service to exit
wait

# If we get here, one of the services has exited
cleanup 