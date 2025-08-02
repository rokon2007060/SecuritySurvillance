#!/bin/bash

# Display section title
print_section() {
  echo
  echo "=============================="
  echo "  $1"
  echo "=============================="
  echo
}

# Check if MongoDB is running
print_section "Checking MongoDB"
if ! pgrep mongod > /dev/null; then
  echo "MongoDB is not running. Attempting to start MongoDB..."
  
  # Try different MongoDB startup methods
  if systemctl is-active --quiet mongod 2>/dev/null; then
    echo "MongoDB service is already active"
  elif sudo systemctl start mongod 2>/dev/null; then
    echo "✅ MongoDB started via systemctl"
    sleep 2
  elif sudo service mongod start 2>/dev/null; then
    echo "✅ MongoDB started via service command"
    sleep 2
  elif command -v mongod >/dev/null 2>&1; then
    echo "⚠️  Starting MongoDB manually (you may need to configure it)"
    echo "💡 Consider installing MongoDB as a service for automatic startup"
    echo "⏩ Continuing without automatic MongoDB startup..."
    echo "   Make sure MongoDB is running manually before using the app"
  else
    echo "❌ MongoDB not found on system"
    echo "💡 Please install MongoDB first:"
    echo "   Ubuntu/Debian: sudo apt install mongodb-server"
    echo "   Or follow: https://docs.mongodb.com/manual/installation/"
    echo "⏩ Continuing anyway - some features may not work"
  fi
else
  echo "✅ MongoDB is already running"
fi

# Setup test users and data
print_section "Setting Up Test Environment"
cd backend
echo "Installing dependencies..."
npm install --silent

echo "Setting up test users..."
node setup_test_users.js

echo "Setting up camera assignments..."
node setup_camera_assignments.js

echo "Test environment setup complete!"
cd ..

# Setup ML service environment
print_section "Setting Up Multi-threaded ML Service"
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

# Install ML service dependencies
echo "Installing ML service dependencies..."
cd ml_service
if [ -f "../venv/bin/activate" ]; then
    source ../venv/bin/activate
fi
python3 -m pip install -r requirements.txt --quiet
cd ..

echo "Starting multi-threaded ML service..."
echo "  - REST API on port 5001"
echo "  - WebSocket server on port 5002"
echo "  - GPU slots: $MAX_GPU_CONCURRENT"
echo "  - Worker threads: $MAX_WORKERS"
cd ml_service
if [ -f "../venv/bin/activate" ]; then
    source ../venv/bin/activate
fi
python3 -c "from app import create_app; app = create_app(); app.run(host='0.0.0.0', port=5001, debug=True)" > ../logs/ml_service.log 2>&1 &
ML_PID=$!
cd ..
echo "ML service started with PID: $ML_PID"

# Wait for ML service to initialize
echo "Waiting for ML service to load MoviNet A2 model (this may take a while)..."
sleep 15

# Check if ML service is responding
echo "Checking ML service health..."
for i in {1..8}; do
  if curl -s http://localhost:5001/health > /dev/null; then
    echo "✅ ML service is healthy and ready"
    break
  else
    echo "Waiting for ML service... (attempt $i/8)"
    sleep 5
  fi
done

# Start backend server
print_section "Starting Backend Server"
cd backend
echo "Starting server..."
PORT=5000 npm start > ../logs/backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend server started with PID: $BACKEND_PID"
cd ..

# Wait for backend to initialize
echo "Waiting for backend to start (5 seconds)..."
sleep 5

# Check if backend is running
if ! kill -0 $BACKEND_PID 2>/dev/null; then
  echo "Backend server failed to start. Check backend.log for details."
  exit 1
fi

# Start frontend development server
print_section "Starting Frontend Server"
cd frontend
echo "Installing dependencies..."
npm install --silent

echo "Starting development server..."
PORT=3000 npm start > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend server started with PID: $FRONTEND_PID"
cd ..

# Wait for frontend to initialize
echo "Waiting for frontend to start (5 seconds)..."
sleep 5

# Check if frontend is running
if ! kill -0 $FRONTEND_PID 2>/dev/null; then
  echo "Frontend server failed to start. Check frontend.log for details."
  exit 1
fi

# Display success message and instructions
print_section "Development Environment Ready"
echo "🤖 ML Service (Multi-threaded): http://localhost:5001/health (PID: $ML_PID)"
echo "🔌 WebSocket Service: ws://localhost:5002"
echo "🗄️  Backend server: http://localhost:5000 (PID: $BACKEND_PID)"
echo "🌐 Frontend server: http://localhost:3000 (PID: $FRONTEND_PID)"
echo
echo "🌐 Access the application at: http://localhost:3000"
echo 
echo "👥 Test User Credentials:"
echo "  📧 Admin:           admin@test.com / admin123"
echo "  🛡️  Security Officer: security@test.com / security123"
echo "  👨‍💼 Operator:        operator@test.com / operator123"
echo "  🚪 Gatekeeper:      gatekeeper@test.com / gatekeeper123"
echo "  👁️  Viewer:          viewer@test.com / viewer123"
echo
echo "📹 Role-based Camera Access:"
echo "  • Admin: Full access to all cameras and management"
echo "  • Security Officer: Access to most cameras with recording/PTZ"
echo "  • Operator: Access to assigned cameras with recording/PTZ"
echo "  • Gatekeeper: Access to gate/entrance cameras with controls"
echo "  • Viewer: Limited view-only access to public cameras"
echo
echo "🚨 Violence Detection (NEW - Multi-threaded):"
echo "  • Real-time frame analysis across multiple cameras"
echo "  • MoviNet A2 model with GPU acceleration"
echo "  • WebSocket-based live detection alerts"
echo "  • Temporal smoothing for reduced false positives"
echo
echo "📈 Monitoring & Testing:"
echo "  • ML stats: curl -H 'x-auth-token: 1122' http://localhost:5001/stats"
echo "  • Performance: curl -H 'x-auth-token: 1122' http://localhost:5001/performance"
echo "  • Test detection: curl http://localhost:5001/test-video?deterministic=true"
echo "  • Multi-camera test: python ml_service/test_threaded_system.py"
echo
echo "📊 To view logs:"
echo "  * ML Service: tail -f logs/ml_service.log"
echo "  * Backend: tail -f logs/backend.log"
echo "  * Frontend: tail -f logs/frontend.log"
echo
echo "⏹️  To stop the servers, run: kill $ML_PID $BACKEND_PID $FRONTEND_PID"
echo "Or press Ctrl+C now to stop all servers"

# Function to cleanup on exit
cleanup() {
  echo
  echo "🛑 Shutting down all services..."
  kill $ML_PID $BACKEND_PID $FRONTEND_PID 2>/dev/null
  echo "✅ All services stopped"
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM

# Wait for user to press Ctrl+C
wait $ML_PID $BACKEND_PID $FRONTEND_PID

# Script will continue here when user presses Ctrl+C
cleanup 