const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

console.log('🎥 Starting direct webcam recording...');

// Create output directory
const outputDir = path.join(__dirname, 'backend/uploads/recordings/6894b075c444e1e0c13cc51f');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const outputFile = path.join(outputDir, 'continuous.webm');

console.log(`📹 Recording to: ${outputFile}`);

// Remove existing file if it's empty
if (fs.existsSync(outputFile)) {
  const stats = fs.statSync(outputFile);
  if (stats.size === 0) {
    fs.unlinkSync(outputFile);
    console.log('🗑️ Removed empty file');
  }
}

// Start FFmpeg recording
const command = ffmpeg()
  .input('/dev/video0')
  .inputOptions([
    '-f', 'v4l2',
    '-video_size', '1280x720',
    '-framerate', '30'
  ])
  .videoCodec('libvpx-vp9')
  .audioCodec('libopus')
  .videoBitrate('1500k')
  .audioBitrate('128k')
  .outputOptions([
    '-preset', 'ultrafast',
    '-tune', 'zerolatency',
    '-f', 'webm',
    '-deadline', 'realtime',
    '-cpu-used', '8',
    '-row-mt', '1',
    '-tile-columns', '2',
    '-frame-parallel', '1'
  ])
  .output(outputFile)
  .on('start', (commandLine) => {
    console.log('✅ Recording started successfully!');
    console.log('📹 Command:', commandLine);
  })
  .on('progress', (progress) => {
    if (progress.frames % 30 === 0) { // Log every 30 frames
      console.log(`📹 Progress: ${progress.frames} frames, ${progress.timemark}, ${progress.fps} fps`);
    }
  })
  .on('end', () => {
    console.log('✅ Recording completed');
    const stats = fs.statSync(outputFile);
    console.log(`📁 Final file size: ${stats.size} bytes`);
    console.log(`📁 File path: ${outputFile}`);
  })
  .on('error', (err) => {
    console.error('❌ Recording error:', err.message);
  });

// Start the recording
command.run();

console.log('🎥 Recording is now running...');
console.log('📹 The file will be continuously updated');
console.log('⏹️ Press Ctrl+C to stop recording');

// Keep the process running
process.on('SIGINT', () => {
  console.log('\n⏹️ Stopping recording...');
  command.kill('SIGTERM');
  process.exit(0);
}); 