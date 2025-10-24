import fs from "fs";
import FormData from "form-data";
import axios from "axios";
import dotenv from "dotenv";
import { info, error, completeCall, trackMetric } from "../utils/logger.js";

dotenv.config();

export class ElevenLabsAudioCleaner {
  constructor() {
    this.apiKey = process.env.ELEVENLABS_API_KEY;
    this.baseUrl = "https://api.elevenlabs.io/v1";
  }

  async cleanWithElevenLabs(inputPath, outputPath, callId) {
    const form = new FormData();
    form.append("audio", fs.createReadStream(inputPath));
    form.append("model", "eleven_monolingual_v1");

    info(callId, "Starting ElevenLabs audio cleaning", { inputPath });

    try {
      const response = await axios.post(
        `${this.baseUrl}/audio-isolation`,
        form,
        {
          headers: {
            "xi-api-key": this.apiKey,
            ...form.getHeaders(),
          },
          responseType: "stream",
          timeout: 120000,
          validateStatus: () => true,
        }
      );

      info(callId, "ElevenLabs API responded", { status: response.status });

      if (response.status !== 200) {
        let errorData = "";
        for await (const chunk of response.data) {
          errorData += chunk.toString();
        }

        error(callId, "ElevenLabs API error", { errorData });
        completeCall(callId, false, { status: response.status });
        throw new Error(`ElevenLabs API error: ${errorData}`);
      }

      return new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(outputPath);
        response.data.pipe(writer);

        writer.on("finish", () => {
          info(callId, "Audio cleaning finished", { outputPath });
          completeCall(callId, true, { outputPath });
          resolve(outputPath);
        });

        writer.on("error", (err) => {
          error(callId, "Error writing cleaned audio file", { message: err.message });
          completeCall(callId, false, { error: err.message });
          reject(err);
        });
      });
    } catch (err) {
      error(callId, "Failed ElevenLabs audio cleaning", { error: err.message });
      completeCall(callId, false, { error: err.message });
      throw new Error(err.message || err);
    }
  }

  async cleanAudio(inputPath, outputPath, callId) {
    info(callId, "cleanAudio called", { inputPath });
    await this.cleanWithElevenLabs(inputPath, outputPath, callId);
    info(callId, "cleanAudio completed", { outputPath });
    return { method: "ElevenLabs Voice Isolator", outputPath };
  }
}
