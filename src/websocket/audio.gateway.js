import fs from "fs";
import path from "path";
import { storeAudio } from "../services/storageService.js";
import { ElevenLabsAudioCleaner } from "../services/ElevenLabsAudioCleaner.js";
import { info, error } from "../utils/logger.js";

const cleaner = new ElevenLabsAudioCleaner();
const audioBuffers = new Map();

export async function handleAudioStream(ws, message, callId = null) {
  try {
    const data = JSON.parse(message.toString());
    callId = callId || `call_${Date.now()}`;

    info(callId, "Received message", { action: data.action });

    if (data.action === "stop") {
      const filename = data.filename || `audio_${Date.now()}.wav`;
      const chunks = audioBuffers.get(ws) || [];

      if (!chunks.length) {
        error(callId, "No audio recorded", { reason: "No chunks received" });
        ws.send(JSON.stringify({ status: "error", error: "No audio recorded." }));
        return;
      }

      await fs.promises.mkdir("temp", { recursive: true });
      const inputPath = path.join("temp", filename);

      const finalBuffer = Buffer.concat(
        chunks.map((c) => Buffer.from(c, "base64"))
      );
      await fs.promises.writeFile(inputPath, finalBuffer);

      info(callId, "Raw audio written to temp", { inputPath, size: finalBuffer.length });

      let finalPath = inputPath;

      if (data.filter) {
        const cleanedFileName = `cleaned_${filename}`;
        const cleanedFilePath = path.join("stored", cleanedFileName);
        await fs.promises.mkdir("stored", { recursive: true });

        try {
          info(callId, "Noise removal started", { outputPath: cleanedFilePath });
          const result = await cleaner.cleanAudio(inputPath, cleanedFilePath, callId);
          finalPath = result.outputPath;

          info(callId, "Noise removal completed", { finalPath });
          if (fs.existsSync(inputPath)) {
            await fs.promises.unlink(inputPath);
            info(callId, "Deleted original temp file after cleaning", { inputPath });
          }
        } catch (err) {
          error(callId, "ElevenLabs cleaning error", { error: err.message });
          finalPath = inputPath; // fallback to raw
        }
      }

      await storeAudio(finalPath, callId);
      info(callId, "Audio stored successfully", { storedPath: finalPath });

      if (fs.existsSync(inputPath) && finalPath !== inputPath) {
        await fs.promises.unlink(inputPath);
        info(callId, "Temp file deleted", { inputPath });
      }

      audioBuffers.delete(ws);

      if (ws.readyState === ws.OPEN) {
        ws.send(
          JSON.stringify({
            status: "ok",
            message: data.filter
              ? "Filtered audio stored successfully."
              : "Raw audio stored successfully.",
            file: finalPath,
          })
        );
      }

      return;
    }

    // Handle live chunks
    const { chunk } = data;
    if (!chunk) return;

    if (!audioBuffers.has(ws)) audioBuffers.set(ws, []);
    audioBuffers.get(ws).push(chunk);

    info(callId, "Chunk received", { chunkLength: chunk.length });
  } catch (err) {
    error(callId || "unknown_call", "Error in handleAudioStream", {
      error: err.message,
      stack: err.stack,
    });

    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ status: "error", error: err.message || err }));
    }
  }
}
