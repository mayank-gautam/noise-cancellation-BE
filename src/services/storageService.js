import fs from "fs";
import path from "path";
import { info, error } from "../utils/logger.js";

export async function storeAudio(filePath, callId) {
  try {
    const targetDir = path.join("stored");

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
      info(callId, "Created 'stored' directory", { directory: targetDir });
    }

    const fileName = path.basename(filePath);
    const destPath = path.join(targetDir, fileName);

    if (filePath !== destPath) {
      await fs.promises.copyFile(filePath, destPath);
      info(callId, "Audio stored successfully", { destination: destPath });
    } else {
      info(callId, "Source and destination are same, skipping copy", {
        path: filePath,
      });
    }

    return destPath;
  } catch (err) {
    error(callId, "Failed to store audio file", {
      error: err.message || err,
      source: filePath,
    });
    throw err;
  }
}
