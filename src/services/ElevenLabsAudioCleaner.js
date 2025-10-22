import fs from "fs";
import FormData from "form-data";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();
export class ElevenLabsAudioCleaner {
  constructor() {
    this.apiKey = process.env.ELEVENLABS_API_KEY;
    this.baseUrl = "https://api.elevenlabs.io/v1";
  }

  async cleanWithElevenLabs(inputPath, outputPath) {
    const form = new FormData();
    form.append("audio", fs.createReadStream(inputPath));
    const response = await axios.post(`${this.baseUrl}/audio-isolation`, form, {
      headers: {
        "xi-api-key": this.apiKey,
        ...form.getHeaders(),
      },
      responseType: "stream",
      timeout: 120000,
    });
    const writer = fs.createWriteStream(outputPath);
    response.data.pipe(writer);
    return new Promise((resolve, reject) => {
      writer.on("finish", () => resolve(outputPath));
      writer.on("error", reject);
    });
  }

  async cleanAudio(inputPath, outputPath) {
    await this.cleanWithElevenLabs(inputPath, outputPath);
    return { method: "ElevenLabs Voice Isolator", outputPath };
  }
}
