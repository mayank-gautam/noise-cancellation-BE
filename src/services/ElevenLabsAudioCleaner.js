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
    form.append("model", "eleven_monolingual_v1");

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

      if (response.status !== 200) {
        let errorData = "";
        for await (const chunk of response.data) {
          errorData += chunk.toString();
        }
        throw new Error(`ElevenLabs API error: ${errorData}`);
      }

      return new Promise((resolve, reject) => {
        const writer = fs.createWriteStream(outputPath);
        response.data.pipe(writer);
        writer.on("finish", () => resolve(outputPath));
        writer.on("error", reject);
      });
    } catch (err) {
      throw new Error(err.message || err);
    }
  }

  async cleanAudio(inputPath, outputPath) {
    await this.cleanWithElevenLabs(inputPath, outputPath);
    return { method: "ElevenLabs Voice Isolator", outputPath };
  }
}
