import fs from "fs";
import path from "path";
import pino from "pino";

const logDir = path.join("logs");
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

const getLogFilePath = () => {
  const date = new Date();
  const fileName = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}-${date.getFullYear()}.log`;
  return path.join(logDir, fileName);
};

let currentLogFile = getLogFilePath();
let logStore = {};

function loadExistingLogs() {
  try {
    if (fs.existsSync(currentLogFile)) {
      const data = fs.readFileSync(currentLogFile, "utf-8");
      logStore = JSON.parse(data);
    }
  } catch (err) {
    console.error("Failed to load existing logs:", err);
    logStore = {};
  }
}

loadExistingLogs();

function checkLogRotation() {
  const newLogFile = getLogFilePath();
  if (newLogFile !== currentLogFile) {
    flushLogs();
    currentLogFile = newLogFile;
    logStore = {};
    loadExistingLogs();
  }
}

const logger = pino(
  {
    level: "info",
    base: null,
    timestamp: () => `,"time":"${new Date().toISOString()}"`,
  },
  pino.destination({ dest: currentLogFile, sync: false })
);

function getLineNumber() {
  const stack = new Error().stack.split("\n")[3] || "";
  const match = stack.match(/\((.*):(\d+):(\d+)\)/);
  if (match) return Number(match[2]);
  return null;
}

export function log(callId, level, message, metadata = {}) {
  checkLogRotation();

  if (!logStore[callId]) {
    logStore[callId] = {
      callId,
      status: "in_progress",
      startTime: new Date().toISOString(),
      logs: [],
      errors: [],
      metrics: {},
    };
  }

  const entry = {
    time: new Date().toISOString(),
    level,
    message: typeof message === "object" ? JSON.stringify(message) : message,
    line: getLineNumber(),
    ...metadata,
  };

  logStore[callId].logs.push(entry);

  if (level === "error") {
    logStore[callId].errors.push(entry);
    logStore[callId].status = "error";
  }

  logger[level]({ callId, ...entry });
}

export const info = (callId, message, metadata) =>
  log(callId, "info", message, metadata);
export const error = (callId, message, metadata) =>
  log(callId, "error", message, metadata);
export const warn = (callId, message, metadata) =>
  log(callId, "warn", message, metadata);

export function completeCall(callId, success = true, metrics = {}) {
  checkLogRotation();

  if (!logStore[callId]) return;

  logStore[callId].status = success ? "success" : "failed";
  logStore[callId].endTime = new Date().toISOString();
  logStore[callId].duration =
    Date.now() - new Date(logStore[callId].startTime).getTime();
  logStore[callId].metrics = { ...logStore[callId].metrics, ...metrics };

  logger.info({
    callId,
    status: logStore[callId].status,
    duration: logStore[callId].duration,
  });
}

export function trackMetric(callId, metricName, value) {
  checkLogRotation();

  if (!logStore[callId]) return;

  if (!logStore[callId].metrics) {
    logStore[callId].metrics = {};
  }

  logStore[callId].metrics[metricName] = value;
}

export function flushLogs() {
  try {
    fs.writeFileSync(
      currentLogFile,
      JSON.stringify(logStore, null, 2),
      "utf-8"
    );
  } catch (err) {
    console.error("Failed to flush logs:", err);
  }
}

// Generate daily summary for monitoring
export function generateSummary() {
  const summary = {
    totalCalls: Object.keys(logStore).length,
    successful: 0,
    failed: 0,
    inProgress: 0,
    errorRate: 0,
    avgDuration: 0,
    errors: [],
  };

  let totalDuration = 0;
  let completedCalls = 0;

  for (const callId in logStore) {
    const call = logStore[callId];

    if (call.status === "success") summary.successful++;
    else if (call.status === "failed" || call.status === "error") {
      summary.failed++;
      summary.errors.push({ callId, errors: call.errors });
    } else summary.inProgress++;

    if (call.duration) {
      totalDuration += call.duration;
      completedCalls++;
    }
  }

  summary.errorRate =
    summary.totalCalls > 0
      ? ((summary.failed / summary.totalCalls) * 100).toFixed(2) + "%"
      : "0%";

  summary.avgDuration =
    completedCalls > 0
      ? Math.round(totalDuration / completedCalls) + "ms"
      : "N/A";

  return summary;
}

setInterval(flushLogs, 5000);

process.on("exit", flushLogs);
process.on("SIGINT", () => {
  flushLogs();
  process.exit();
});
process.on("SIGTERM", () => {
  flushLogs();
  process.exit();
});
