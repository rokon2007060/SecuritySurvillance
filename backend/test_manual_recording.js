const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

console.log('🎥 Starting manual webcam recording test...');

// Create output directory
const outputDir = path.join(__dirname, 'backend/uploads/recordings/6894b075c444e1e0c13cc51f');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const outputFile = path.join(outputDir, 'test_recording.webm');

console.log(`📹 Recording to: ${outputFile}`);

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
    console.log('✅ Recording started:', commandLine);
  })
  .on('progress', (progress) => {
    console.log(`📹 Progress: ${progress.frames} frames, ${progress.timemark}`);
  })
  .on('end', () => {
    console.log('✅ Recording completed');
    const stats = fs.statSync(outputFile);
    console.log(`📁 File size: ${stats.size} bytes`);
  })
  .on('error', (err) => {
    console.error('❌ Recording error:', err.message);
  });

// Start recording for 10 seconds
command.run();

// Stop after 10 seconds
setTimeout(() => {
  console.log('⏹️ Stopping recording...');
  command.kill('SIGTERM');
}, 10000); 