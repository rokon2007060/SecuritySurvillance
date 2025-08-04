const mongoose = require('mongoose');
const config = require('../config/config');

mongoose.connect(config.database.uri, config.database.options)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

async function fixMongoDBIndexes() {
  try {
    console.log('🔧 Fixing MongoDB indexes...\n');

    const db = mongoose.connection.db;
    const collection = db.collection('videorecordings');

    // 1. List all indexes
    console.log('1. Current indexes:');
    const indexes = await collection.indexes();
    indexes.forEach(index => {
      console.log(`   - ${index.name}: ${JSON.stringify(index.key)}`);
    });

    // 2. Drop problematic indexes
    console.log('\n2. Dropping problematic indexes...');
    
    try {
      // Drop recordingId index if it exists
      await collection.dropIndex('recordingId_1');
      console.log('✅ Dropped recordingId_1 index');
    } catch (error) {
      console.log('⚠️ recordingId_1 index not found (already dropped)');
    }

    try {
      // Drop any other problematic indexes
      await collection.dropIndex('recordingId_-1');
      console.log('✅ Dropped recordingId_-1 index');
    } catch (error) {
      console.log('⚠️ recordingId_-1 index not found');
    }

    // 3. Recreate proper indexes
    console.log('\n3. Recreating proper indexes...');
    
    // Create indexes that should exist
    await collection.createIndex({ cameraId: 1, startTime: -1 });
    console.log('✅ Created cameraId_1_startTime_-1 index');
    
    await collection.createIndex({ status: 1 });
    console.log('✅ Created status_1 index');
    
    await collection.createIndex({ 'metadata.motionDetected': 1 });
    console.log('✅ Created metadata.motionDetected_1 index');
    
    await collection.createIndex({ 'metadata.anomalyDetected': 1 });
    console.log('✅ Created metadata.anomalyDetected_1 index');

    // 4. List final indexes
    console.log('\n4. Final indexes:');
    const finalIndexes = await collection.indexes();
    finalIndexes.forEach(index => {
      console.log(`   - ${index.name}: ${JSON.stringify(index.key)}`);
    });

    console.log('\n🎉 MongoDB index fixes completed!');
    console.log('✅ Recording system should now work without duplicate key errors.');

  } catch (error) {
    console.error('❌ Error fixing indexes:', error);
  } finally {
    await mongoose.connection.close();
    console.log('✅ MongoDB connection closed');
  }
}

fixMongoDBIndexes(); 