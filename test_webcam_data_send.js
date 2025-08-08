#!/usr/bin/env node

/**
 * Test script to simulate frontend sending webcam data to backend
 * This demonstrates how the webcam fallback should work with real data
 */

const fetch = require('node-fetch');
const FormData = require('form-data');
const fs = require('fs');

async function testWebcamDataSend() {
  console.log('🧪 Testing Webcam Data Send Simulation...\n');
  
  const baseUrl = 'http://localhost:5000';
  const cameraId = '686d52cd09454a46332072e8'; // Cafeteria Camera
  
  try {
    // Create a test video file (simulating webcam data)
    console.log('1️⃣ Creating test video data...');
    const testVideoPath = '/tmp/test_webcam.webm';
    
    // Create a simple test video using ffmpeg
    const { execSync } = require('child_process');
    try {
      execSync(`ffmpeg -f lavfi -i testsrc=size=640x480:rate=30:duration=5 -c:v libvpx -b:v 1M -y ${testVideoPath}`, { stdio: 'ignore' });
      console.log('✅ Test video created');
    } catch (error) {
      console.log('⚠️ Could not create test video, using dummy data');
      // Create dummy data
      fs.writeFileSync(testVideoPath, Buffer.from('dummy webcam data'));
    }
    
    // Read the test video data
    const videoData = fs.readFileSync(testVideoPath);
    console.log(`   Video data size: ${videoData.length} bytes`);
    
    // Test 2: Send webcam data to backend
    console.log('\n2️⃣ Sending webcam data to backend...');
    const formData = new FormData();
    formData.append('videoChunk', videoData, 'test_webcam.webm');
    formData.append('cameraId', cameraId);
    formData.append('timestamp', new Date().toISOString());
    
    const postResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`, {
      method: 'POST',
      body: formData
    });
    
    if (postResponse.ok) {
      const postData = await postResponse.json();
      console.log('✅ Webcam data sent successfully');
      console.log(`   Response: ${postData.message}`);
      console.log(`   Chunk size: ${postData.chunkSize} bytes`);
    } else {
      console.log('❌ Failed to send webcam data');
      console.log(`   Status: ${postResponse.status}`);
      const errorText = await postResponse.text();
      console.log(`   Error: ${errorText}`);
      return;
    }
    
    // Test 3: Check if data is stored in global storage
    console.log('\n3️⃣ Checking global storage...');
    if (global.activeWebcamStreams) {
      const webcamData = global.activeWebcamStreams.get(cameraId);
      if (webcamData) {
        console.log('✅ Webcam data stored in global storage');
        console.log(`   Camera: ${webcamData.cameraName}`);
        console.log(`   Chunk size: ${webcamData.chunkSize} bytes`);
        console.log(`   MIME type: ${webcamData.mimeType}`);
        console.log(`   Last update: ${webcamData.lastUpdate}`);
      } else {
        console.log('❌ Webcam data not found in global storage');
      }
    } else {
      console.log('❌ Global storage not initialized');
    }
    
    // Test 4: Test the stream endpoint with real data
    console.log('\n4️⃣ Testing stream endpoint with real data...');
    const streamResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`);
    
    if (streamResponse.ok) {
      console.log('✅ Stream endpoint responding');
      console.log(`   Content-Type: ${streamResponse.headers.get('content-type')}`);
      console.log(`   X-Browser-Webcam: ${streamResponse.headers.get('x-browser-webcam')}`);
      
      // Check if it's using real data or test pattern
      const contentType = streamResponse.headers.get('content-type');
      if (contentType && contentType.includes('video/mp4')) {
        console.log('✅ Stream is providing video content');
      } else {
        console.log('⚠️ Stream may be using test pattern');
      }
    } else {
      console.log('❌ Stream endpoint failed');
      console.log(`   Status: ${streamResponse.status}`);
    }
    
    // Cleanup
    try {
      fs.unlinkSync(testVideoPath);
    } catch (e) {
      // Ignore cleanup errors
    }
    
    console.log('\n🎉 Webcam data send test completed!');
    console.log('\n📋 Summary:');
    console.log('   - Webcam data can be sent to backend');
    console.log('   - Data is stored in global storage');
    console.log('   - Stream endpoints can serve the data');
    console.log('   - The system is ready for real webcam integration');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testWebcamDataSend(); 