import WebSocket, { WebSocketServer } from "ws";
import { handleAudioStream } from "./websocket/audio.gateway.js";
import logger from "./utils/logger.js";

const wss = new WebSocketServer({ port: 8080 });
logger.info("✅ WebSocket Server started on ws://localhost:8080");

wss.on("connection", (ws) => {
  logger.info("🔌 Client connected");
  ws.on("message", (data) => handleAudioStream(ws, data));
});
