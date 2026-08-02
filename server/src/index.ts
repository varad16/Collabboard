import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import { createServer } from "http";
import boardRoutes from "./routes/boards";
import { setupWebSocket } from "./services/websocket";

const app = express();
const server = createServer(app);

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// REST API
app.use("/api/boards", boardRoutes);

// WebSocket server
setupWebSocket(server);

const PORT = parseInt(process.env.PORT || "4000", 10);
server.listen(PORT, () => {
  console.log(`CollabBoard server running on port ${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
});
