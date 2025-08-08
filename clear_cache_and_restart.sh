#!/bin/bash

echo "🧹 Clearing cache and restarting development server..."

# Kill any existing processes
echo "Stopping existing processes..."
pkill -f "node.*server" 2>/dev/null
pkill -f "npm.*start" 2>/dev/null
pkill -f "npm.*dev" 2>/dev/null

# Clear cache directories
echo "Clearing cache directories..."
rm -rf frontend/build 2>/dev/null
rm -rf frontend/node_modules/.cache 2>/dev/null
rm -rf frontend/.cache 2>/dev/null
rm -rf backend/logs/* 2>/dev/null

# Clear browser cache files
echo "Clearing browser cache files..."
rm -rf public/console.txt 2>/dev/null

# Wait a moment
sleep 2

echo "🚀 Starting development server..."
npm run dev &

echo "✅ Development server started!"
echo "📝 Please refresh your browser with Ctrl+F5 (hard refresh) to clear browser cache"
echo "🔍 Check the browser console to see the correct WebSocket URLs" 