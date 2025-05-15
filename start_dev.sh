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
  echo "MongoDB is not running. Starting MongoDB..."
  sudo service mongod start || (echo "Failed to start MongoDB" && exit 1)
  sleep 2
  echo "MongoDB started"
else
  echo "MongoDB is already running"
fi

# Start backend server
print_section "Starting Backend Server"
cd backend
echo "Installing dependencies..."
npm install --silent

echo "Starting server..."
PORT=5000 npm start > ../backend.log 2>&1 &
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
PORT=3000 npm start > ../frontend.log 2>&1 &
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
print_section "Servers Started Successfully"
echo "Backend server running on port 5000 (PID: $BACKEND_PID)"
echo "Frontend server running on port 3000 (PID: $FRONTEND_PID)"
echo
echo "Access the application at: http://localhost:3000"
echo 
echo "To view logs:"
echo "  * Backend: tail -f backend.log"
echo "  * Frontend: tail -f frontend.log"
echo
echo "To stop the servers, run: kill $BACKEND_PID $FRONTEND_PID"
echo "Or press Ctrl+C now to stop both servers"

# Wait for user to press Ctrl+C
wait $BACKEND_PID $FRONTEND_PID

# Script will continue here when user presses Ctrl+C
echo
echo "Shutting down servers..."
kill $BACKEND_PID $FRONTEND_PID 2>/dev/null

echo "Servers stopped" 