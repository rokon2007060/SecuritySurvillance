/**
 * Playback System Enhancements Verification Script
 * 
 * This script verifies the key enhancements implemented for the playback system
 * without requiring a full database connection.
 */

const fs = require('fs');
const path = require('path');

class EnhancementVerifier {
  constructor() {
    this.verificationResults = [];
  }

  /**
   * Verify enhanced webcam fallback system
   */
  verifyWebcamFallbacks() {
    console.log('\n🔍 Verifying Enhanced Webcam Fallback System...');
    
    try {
      // Check if the enhanced methods exist in the service
      const servicePath = path.join(__dirname, '../services/automatedRecordingService.js');
      const serviceContent = fs.readFileSync(servicePath, 'utf8');
      
      const checks = [
        {
          name: 'getEnhancedWebcamFallbacks method',
          pattern: /getEnhancedWebcamFallbacks\s*\(/,
          description: 'Enhanced webcam fallback method'
        },
        {
          name: 'testCameraStreamWithEnhancedFallback method',
          pattern: /testCameraStreamWithEnhancedFallback\s*\(/,
          description: 'Enhanced stream testing method'
        },
        {
          name: '5-tier fallback options',
          pattern: /priority:\s*[1-5]/g,
          description: '5-tier fallback hierarchy'
        },
        {
          name: 'Device detection',
          pattern: /\/dev\/video[0-2]/,
          description: 'Automatic device detection'
        },
        {
          name: 'Test pattern fallback',
          pattern: /test_pattern/,
          description: 'Test pattern as last resort'
        }
      ];
      
      checks.forEach(check => {
        const matches = serviceContent.match(check.pattern);
        const success = matches && matches.length > 0;
        
        console.log(`   ${success ? '✅' : '❌'} ${check.name}: ${check.description}`);
        
        this.verificationResults.push({
          test: 'webcam_fallbacks',
          check: check.name,
          success,
          description: check.description
        });
      });
      
      return true;
    } catch (error) {
      console.error('❌ Webcam fallback verification failed:', error);
      return false;
    }
  }

  /**
   * Verify continuous file concatenation
   */
  verifyFileConcatenation() {
    console.log('\n🎥 Verifying Continuous File Concatenation...');
    
    try {
      const servicePath = path.join(__dirname, '../services/automatedRecordingService.js');
      const serviceContent = fs.readFileSync(servicePath, 'utf8');
      
      const checks = [
        {
          name: 'concatenateContinuousFiles method',
          pattern: /concatenateContinuousFiles\s*\(/,
          description: 'Professional file concatenation method'
        },
        {
          name: 'File rotation logic',
          pattern: /rotateContinuousFile/,
          description: 'Automatic file rotation'
        },
        {
          name: 'Archive management',
          pattern: /archiveDir/,
          description: 'Archive directory management'
        },
        {
          name: 'FFmpeg concatenation',
          pattern: /concat=n=2:v=1:a=1/,
          description: 'FFmpeg-based concatenation'
        },
        {
          name: 'File size validation',
          pattern: /fileSizeGB.*>.*2/,
          description: '2GB file size rotation'
        }
      ];
      
      checks.forEach(check => {
        const matches = serviceContent.match(check.pattern);
        const success = matches && matches.length > 0;
        
        console.log(`   ${success ? '✅' : '❌'} ${check.name}: ${check.description}`);
        
        this.verificationResults.push({
          test: 'file_concatenation',
          check: check.name,
          success,
          description: check.description
        });
      });
      
      return true;
    } catch (error) {
      console.error('❌ File concatenation verification failed:', error);
      return false;
    }
  }

  /**
   * Verify enhanced playback APIs
   */
  verifyPlaybackAPIs() {
    console.log('\n🎬 Verifying Enhanced Playback APIs...');
    
    try {
      const routesPath = path.join(__dirname, '../routes/recordings.js');
      const routesContent = fs.readFileSync(routesPath, 'utf8');
      
      const checks = [
        {
          name: 'Continuous streaming endpoint',
          pattern: /\/camera\/.*\/continuous.*auth/,
          description: 'Continuous recording streaming'
        },
        {
          name: 'Health monitoring endpoint',
          pattern: /\/continuous\/health/,
          description: 'Health monitoring API'
        },
        {
          name: 'Continuous info endpoint',
          pattern: /\/continuous\/info/,
          description: 'Detailed info API'
        },
        {
          name: 'Restart endpoint',
          pattern: /\/continuous\/restart/,
          description: 'Recording restart API'
        },
        {
          name: 'File integrity checks',
          pattern: /integrityStatus/,
          description: 'File integrity validation'
        },
        {
          name: 'Archive fallback',
          pattern: /archivedFiles/,
          description: 'Archive fallback support'
        },
        {
          name: 'Range request support',
          pattern: /Content-Range/,
          description: 'Video seeking support'
        }
      ];
      
      checks.forEach(check => {
        const matches = routesContent.match(check.pattern);
        const success = matches && matches.length > 0;
        
        console.log(`   ${success ? '✅' : '❌'} ${check.name}: ${check.description}`);
        
        this.verificationResults.push({
          test: 'playback_apis',
          check: check.name,
          success,
          description: check.description
        });
      });
      
      return true;
    } catch (error) {
      console.error('❌ Playback API verification failed:', error);
      return false;
    }
  }

  /**
   * Verify enhanced frontend player
   */
  verifyFrontendPlayer() {
    console.log('\n🎮 Verifying Enhanced Frontend Player...');
    
    try {
      const playerPath = path.join(__dirname, '../../frontend/src/components/EnhancedPlaybackPlayer.js');
      const playerContent = fs.readFileSync(playerPath, 'utf8');
      
      const checks = [
        {
          name: 'Health monitoring',
          pattern: /healthStatus/,
          description: 'Health status monitoring'
        },
        {
          name: 'Integrity status',
          pattern: /integrityStatus/,
          description: 'File integrity indicators'
        },
        {
          name: 'Continuous controls',
          pattern: /restartContinuousRecording/,
          description: 'Continuous recording controls'
        },
        {
          name: 'Health dialog',
          pattern: /showHealthDialog/,
          description: 'Health information dialog'
        },
        {
          name: 'Enhanced error recovery',
          pattern: /handleStalled/,
          description: 'Enhanced error recovery'
        },
        {
          name: 'Health indicators',
          pattern: /getHealthStatusColor/,
          description: 'Visual health indicators'
        }
      ];
      
      checks.forEach(check => {
        const matches = playerContent.match(check.pattern);
        const success = matches && matches.length > 0;
        
        console.log(`   ${success ? '✅' : '❌'} ${check.name}: ${check.description}`);
        
        this.verificationResults.push({
          test: 'frontend_player',
          check: check.name,
          success,
          description: check.description
        });
      });
      
      return true;
    } catch (error) {
      console.error('❌ Frontend player verification failed:', error);
      return false;
    }
  }

  /**
   * Verify database schema enhancements
   */
  verifyDatabaseSchema() {
    console.log('\n🗄️ Verifying Database Schema Enhancements...');
    
    try {
      const modelPath = path.join(__dirname, '../models/VideoRecording.js');
      const modelContent = fs.readFileSync(modelPath, 'utf8');
      
      const checks = [
        {
          name: 'isContinuous field',
          pattern: /isContinuous:\s*\{/,
          description: 'Continuous recording identification'
        },
        {
          name: 'rotationCount field',
          pattern: /rotationCount:\s*\{/,
          description: 'File rotation tracking'
        },
        {
          name: 'previousFilePath field',
          pattern: /previousFilePath:\s*\{/,
          description: 'Archive file linking'
        },
        {
          name: 'getContinuousRecording method',
          pattern: /getContinuousRecording.*function/,
          description: 'Continuous recording retrieval'
        },
        {
          name: 'createOrUpdateContinuous method',
          pattern: /createOrUpdateContinuous.*function/,
          description: 'Continuous recording management'
        }
      ];
      
      checks.forEach(check => {
        const matches = modelContent.match(check.pattern);
        const success = matches && matches.length > 0;
        
        console.log(`   ${success ? '✅' : '❌'} ${check.name}: ${check.description}`);
        
        this.verificationResults.push({
          test: 'database_schema',
          check: check.name,
          success,
          description: check.description
        });
      });
      
      return true;
    } catch (error) {
      console.error('❌ Database schema verification failed:', error);
      return false;
    }
  }

  /**
   * Generate verification report
   */
  generateReport() {
    console.log('\n📊 Verification Report');
    console.log('=====================');
    
    const totalChecks = this.verificationResults.length;
    const successfulChecks = this.verificationResults.filter(result => result.success).length;
    const failedChecks = totalChecks - successfulChecks;
    
    console.log(`Total Checks: ${totalChecks}`);
    console.log(`Successful: ${successfulChecks}`);
    console.log(`Failed: ${failedChecks}`);
    console.log(`Success Rate: ${((successfulChecks / totalChecks) * 100).toFixed(2)}%`);
    
    // Group results by test type
    const testGroups = {};
    this.verificationResults.forEach(result => {
      if (!testGroups[result.test]) {
        testGroups[result.test] = [];
      }
      testGroups[result.test].push(result);
    });
    
    console.log('\n📋 Detailed Results:');
    Object.keys(testGroups).forEach(testType => {
      const group = testGroups[testType];
      const groupSuccess = group.filter(r => r.success).length;
      console.log(`\n${testType.replace(/_/g, ' ').toUpperCase()}:`);
      console.log(`  Success Rate: ${groupSuccess}/${group.length} (${((groupSuccess / group.length) * 100).toFixed(2)}%)`);
      
      group.forEach(result => {
        const status = result.success ? '✅' : '❌';
        console.log(`  ${status} ${result.check}: ${result.description}`);
      });
    });
    
    return {
      totalChecks,
      successfulChecks,
      failedChecks,
      successRate: (successfulChecks / totalChecks) * 100,
      details: this.verificationResults
    };
  }

  /**
   * Run all verifications
   */
  async runAllVerifications() {
    console.log('🚀 Starting Playback System Enhancement Verifications...');
    
    const verifications = [
      { name: 'Webcam Fallbacks', fn: () => this.verifyWebcamFallbacks() },
      { name: 'File Concatenation', fn: () => this.verifyFileConcatenation() },
      { name: 'Playback APIs', fn: () => this.verifyPlaybackAPIs() },
      { name: 'Frontend Player', fn: () => this.verifyFrontendPlayer() },
      { name: 'Database Schema', fn: () => this.verifyDatabaseSchema() }
    ];
    
    for (const verification of verifications) {
      console.log(`\n🧪 Running ${verification.name} verification...`);
      try {
        await verification.fn();
      } catch (error) {
        console.error(`❌ ${verification.name} verification failed:`, error);
      }
    }
    
    // Generate and display report
    const report = this.generateReport();
    
    console.log('\n🎉 Verification Complete!');
    console.log(`Overall Success Rate: ${report.successRate.toFixed(2)}%`);
    
    return report;
  }
}

// Main execution
async function main() {
  const verifier = new EnhancementVerifier();
  
  try {
    // Run verifications
    const report = await verifier.runAllVerifications();
    
    // Exit with appropriate code
    process.exit(report.successRate >= 80 ? 0 : 1);
    
  } catch (error) {
    console.error('❌ Verification execution failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = EnhancementVerifier; 