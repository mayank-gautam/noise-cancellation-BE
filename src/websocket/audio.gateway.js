import fs from "fs";
import { storeAudio } from "../services/storageService.js";
import { ElevenLabsAudioCleaner } from "../services/ElevenLabsAudioCleaner.js";
import  logger from "../utils/logger.js";

const cleaner = new ElevenLabsAudioCleaner();

export async function handleAudioStream(ws, message) {
  try {
    const data = JSON.parse(message.toString());
    const { chunk, filename, filter } = data; // <--- "filter" variable comes from frontend
    const buffer = Buffer.from(chunk, "base64");

    const inputPath = `temp/${filename}`;
    const outputPath = `uploads/cleaned_${filename}`;

    // Ensure directories exist
    if (!fs.existsSync("temp")) fs.mkdirSync("temp");
    if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");

    // Save the input chunk
    await fs.promises.writeFile(inputPath, buffer);

    let finalPath = inputPath;

    if (filter) {
      logger.info("🎛️ Noise removal enabled. Cleaning audio...");
      const result = await cleaner.cleanAudio(inputPath, outputPath);
      finalPath = result.outputPath;
    } else {
      logger.info("🚫 Filter disabled. Storing raw audio...");
    }

    // Store the file (either filtered or raw)
    await storeAudio(finalPath);

    ws.send(JSON.stringify({
      status: "ok",
      message: filter
        ? "Filtered audio stored successfully."
        : "Raw audio stored successfully.",
      file: finalPath
    }));
  } catch (err) {
    logger.error("Error in handleAudioStream:", err.message);
    ws.send(JSON.stringify({ status: "error", error: err.message }));
  }
}
