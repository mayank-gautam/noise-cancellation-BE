import WebSocket, { WebSocketServer } from "ws";
import { handleAudioStream } from "./websocket/audio.gateway.js";
import { info, error } from "./utils/logger.js";

const wss = new WebSocketServer({ port: 8080 });

info("server", "✅ WebSocket Server started", {
  url: "ws://localhost:8080",
});

wss.on("connection", (ws, req) => {
  const clientId = `call_${Date.now()}`;

  info(clientId, "🔌 Client connected", {
    ip: req.socket.remoteAddress,
    port: req.socket.remotePort,
  });

  ws.on("message", (data) => {
    info(clientId, "📨 Message received from client");
    handleAudioStream(ws, data, clientId);
  });

  ws.on("close", (code, reason) => {
    info(clientId, "❌ Client disconnected", {
      code,
      reason: reason ? reason.toString() : "No reason provided",
    });
  });

  ws.on("error", (err) => {
    error(clientId, "⚠️ WebSocket connection error", {
      error: err.message,
      stack: err.stack,
    });
  });
});

wss.on("error", (err) => {
  error("server", "WebSocket server error", {
    error: err.message,
    stack: err.stack,
  });
});
