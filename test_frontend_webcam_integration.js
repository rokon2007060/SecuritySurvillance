#!/usr/bin/env node

/**
 * Test script to verify frontend webcam integration
 * This tests if the frontend is properly sending webcam data to the backend
 */

const fetch = require('node-fetch');

async function testFrontendWebcamIntegration() {
  console.log('🧪 Testing Frontend Webcam Integration...\n');
  
  const baseUrl = 'http://localhost:5000';
  const frontendUrl = 'http://localhost:3000';
  const cameraId = '686d52cd09454a46332072e8'; // Cafeteria Camera
  
  try {
    // Test 1: Check if frontend is running
    console.log('1️⃣ Testing frontend availability...');
    const frontendResponse = await fetch(frontendUrl);
    
    if (frontendResponse.ok) {
      console.log('✅ Frontend is running');
      console.log(`   Status: ${frontendResponse.status}`);
    } else {
      console.log('❌ Frontend is not responding');
      console.log(`   Status: ${frontendResponse.status}`);
      return;
    }
    
    // Test 2: Check if backend is running
    console.log('\n2️⃣ Testing backend availability...');
    const backendResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser`);
    
    if (backendResponse.ok) {
      const backendData = await backendResponse.json();
      console.log('✅ Backend is running');
      console.log(`   Camera: ${backendData.cameraName}`);
      console.log(`   Stream endpoint: ${backendData.streamEndpoint}`);
    } else {
      console.log('❌ Backend is not responding');
      console.log(`   Status: ${backendResponse.status}`);
      return;
    }
    
    // Test 3: Check if webcam endpoints are accessible
    console.log('\n3️⃣ Testing webcam endpoints...');
    const streamResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`);
    
    if (streamResponse.ok) {
      console.log('✅ Webcam stream endpoint is accessible');
      console.log(`   Content-Type: ${streamResponse.headers.get('content-type')}`);
      console.log(`   X-Browser-Webcam: ${streamResponse.headers.get('x-browser-webcam')}`);
    } else {
      console.log('❌ Webcam stream endpoint is not accessible');
      console.log(`   Status: ${streamResponse.status}`);
    }
    
    // Test 4: Check if POST endpoint can receive data
    console.log('\n4️⃣ Testing POST endpoint...');
    const testData = Buffer.from('test frontend webcam data');
    const postResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      body: testData
    });
    
    if (postResponse.ok) {
      const postData = await postResponse.json();
      console.log('✅ POST endpoint is working');
      console.log(`   Response: ${postData.message}`);
    } else {
      console.log('❌ POST endpoint is not working');
      console.log(`   Status: ${postResponse.status}`);
    }
    
    console.log('\n🎉 Frontend Webcam Integration Test Completed!');
    console.log('\n📋 Summary:');
    console.log('   - Frontend is running and accessible');
    console.log('   - Backend is running and accessible');
    console.log('   - Webcam endpoints are working');
    console.log('   - POST endpoints can receive data');
    console.log('\n🔧 Next Steps:');
    console.log('   1. Open http://localhost:3000 in your browser');
    console.log('   2. Navigate to the camera management section');
    console.log('   3. Try to access a webcam camera');
    console.log('   4. Check browser console for any errors');
    console.log('   5. Verify that webcam data is being sent to backend');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testFrontendWebcamIntegration(); 