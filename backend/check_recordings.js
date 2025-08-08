const mongoose = require('mongoose');
const config = require('./backend/config/config');

async function checkRecordings() {
  try {
    await mongoose.connect(config.database.uri, config.database.options);
    console.log('✅ Connected to MongoDB');
    
    const VideoRecording = require('./backend/models/VideoRecording');
    
    // Check continuous recordings
    const continuousRecordings = await VideoRecording.find({isContinuous: true});
    console.log(`\n📹 Found ${continuousRecordings.length} continuous recordings:`);
    
    continuousRecordings.forEach(recording => {
      console.log(`\n🎥 Camera: ${recording.cameraId}`);
      console.log(`   Status: ${recording.status}`);
      console.log(`   File: ${recording.filePath}`);
      console.log(`   Size: ${recording.size || 'N/A'} bytes`);
      console.log(`   Stream Type: ${recording.streamType || 'N/A'}`);
      console.log(`   Fallback Used: ${recording.fallbackUsed || false}`);
      console.log(`   Rotation Count: ${recording.rotationCount || 0}`);
    });
    
    // Check all recordings
    const allRecordings = await VideoRecording.find({});
    console.log(`\n📊 Total recordings: ${allRecordings.length}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

checkRecordings(); 