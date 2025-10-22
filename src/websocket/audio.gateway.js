import fs from "fs";
import path from "path";
import { storeAudio } from "../services/storageService.js";
import { ElevenLabsAudioCleaner } from "../services/ElevenLabsAudioCleaner.js";
import logger from "../utils/logger.js";

const cleaner = new ElevenLabsAudioCleaner();
const audioBuffers = new Map();

export async function handleAudioStream(ws, message) {
  try {
    const data = JSON.parse(message.toString());
    if (data.action === "stop") {
      const filename = data.filename || `audio_${Date.now()}.wav`;
      const chunks = audioBuffers.get(ws) || [];

      if (chunks.length === 0) {
        ws.send(
          JSON.stringify({ status: "error", error: "No audio recorded." })
        );
        return;
      }

      await fs.promises.mkdir("uploads", { recursive: true });

      const inputPath = path.join("temp", filename);
      const outputPath = path.join("uploads", `cleaned_${filename}`);

      const finalBuffer = Buffer.concat(
        chunks.map((c) => Buffer.from(c, "base64"))
      );
      await fs.promises.mkdir("temp", { recursive: true });
      await fs.promises.writeFile(inputPath, finalBuffer);

      let finalPath = inputPath;
      if (data.filter) {
        logger.info("🎛️ Noise removal enabled. Cleaning audio...");
        const result = await cleaner.cleanAudio(inputPath, outputPath);
        finalPath = result.outputPath;
      } else {
        logger.info("🚫 Filter disabled. Storing raw audio...");
      }

      await storeAudio(finalPath);

      if (fs.existsSync(inputPath)) {
        await fs.promises.unlink(inputPath);
        logger.info(`🗑️ Temp file deleted: ${inputPath}`);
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

    const { chunk } = data;
    if (!chunk) return;

    if (!audioBuffers.has(ws)) audioBuffers.set(ws, []);
    audioBuffers.get(ws).push(chunk);
  } catch (err) {
    logger.error(`Error in handleAudioStream: ${err.stack || err}`);
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ status: "error", error: err.message || err }));
    }
  }
}
