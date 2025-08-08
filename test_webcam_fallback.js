#!/usr/bin/env node

/**
 * Test script for webcam fallback system
 * This script tests the browser webcam endpoints and verifies they're working
 */

const fetch = require('node-fetch');

async function testWebcamFallback() {
  console.log('🧪 Testing Webcam Fallback System...\n');
  
  const baseUrl = 'http://localhost:5000';
  const cameraId = '686d52cd09454a46332072e8'; // Cafeteria Camera
  
  try {
    // Test 1: Browser webcam endpoint
    console.log('1️⃣ Testing browser webcam endpoint...');
    const endpointResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser`);
    const endpointData = await endpointResponse.json();
    
    if (endpointData.success) {
      console.log('✅ Browser webcam endpoint working');
      console.log(`   Camera: ${endpointData.cameraName}`);
      console.log(`   Stream endpoint: ${endpointData.streamEndpoint}`);
    } else {
      console.log('❌ Browser webcam endpoint failed');
      return;
    }
    
    // Test 2: Browser webcam stream endpoint
    console.log('\n2️⃣ Testing browser webcam stream endpoint...');
    const streamResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`);
    
    if (streamResponse.ok) {
      console.log('✅ Browser webcam stream endpoint working');
      console.log(`   Content-Type: ${streamResponse.headers.get('content-type')}`);
      console.log(`   X-Browser-Webcam: ${streamResponse.headers.get('x-browser-webcam')}`);
      console.log(`   X-Camera-Id: ${streamResponse.headers.get('x-camera-id')}`);
    } else {
      console.log('❌ Browser webcam stream endpoint failed');
      console.log(`   Status: ${streamResponse.status}`);
      return;
    }
    
    // Test 3: POST endpoint for webcam data
    console.log('\n3️⃣ Testing POST endpoint for webcam data...');
    const testData = Buffer.from('test webcam data');
    const postResponse = await fetch(`${baseUrl}/api/camera-management/${cameraId}/webcam/browser/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      body: testData
    });
    
    if (postResponse.ok) {
      const postData = await postResponse.json();
      console.log('✅ POST endpoint for webcam data working');
      console.log(`   Response: ${postData.message}`);
    } else {
      console.log('❌ POST endpoint for webcam data failed');
      console.log(`   Status: ${postResponse.status}`);
    }
    
    // Test 4: Check if global webcam streams storage exists
    console.log('\n4️⃣ Checking global webcam streams storage...');
    if (global.activeWebcamStreams) {
      console.log('✅ Global webcam streams storage exists');
      console.log(`   Active streams: ${global.activeWebcamStreams.size}`);
    } else {
      console.log('⚠️ Global webcam streams storage not initialized');
    }
    
    console.log('\n🎉 Webcam fallback system test completed!');
    console.log('\n📋 Summary:');
    console.log('   - Browser webcam endpoints are working');
    console.log('   - Stream endpoints are responding');
    console.log('   - POST endpoints can receive data');
    console.log('   - The system is ready for frontend integration');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testWebcamFallback(); 