import { info, error, completeCall, trackMetric } from "../utils/logger.js";

const callId = "call_198";
const inputPath = "oka";

// Simulate a call workflow
async function testLogging() {
  try {
    // Start logging
    info(callId, "Starting ElevenLabs audio cleaning", { input: inputPath });
    
    // Simulate some processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    info(callId, "Audio cleaning in progress", { 
      file: inputPath,
      progress: "50%" 
    });
    
    
    info(callId, "Audio cleaning completed", { 
      output: "cleaned_oka.mp3",
      quality: "high" 
    });
    
    // Mark call as successful
    completeCall(callId, true, { 
      finalQuality: "high",
      compressionRatio: 0.8 
    });
    
    console.log("✅ Test completed successfully");
    
  } catch (err) {
    error(callId, "Failed to clean audio", { 
      error: err.message, 
      stack: err.stack 
    });
    
    completeCall(callId, false);
    
    console.log("❌ Test failed");
  }
}

// Test error scenario
async function testErrorLogging() {
  const errorCallId = "call_199";
  
  try {
    info(errorCallId, "Starting audio processing");
    
    // Simulate an error
    throw new Error("File not found: oka.mp3");
    
  } catch (err) {
    error(errorCallId, "Processing failed", { 
      error: err.message,
      input: inputPath 
    });
    
    completeCall(errorCallId, false);
  }
}

// Run tests
testLogging();
setTimeout(() => testErrorLogging(), 3000);