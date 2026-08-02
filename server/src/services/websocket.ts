import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage, Server } from "http";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { v4 as uuidv4 } from "uuid";
import { roomManager, UserPresence } from "./YjsRoomManager";

// Message types
const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_PRESENCE = 3;

const COLORS = [
  "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4",
  "#FFEAA7", "#DDA0DD", "#98D8C8", "#F7DC6F",
  "#BB8FCE", "#85C1E9", "#F0B27A", "#82E0AA",
];

interface ConnMeta {
  id: string;
  roomId: string;
  user: UserPresence;
  alive: boolean;
}

const connections = new Map<WebSocket, ConnMeta>();

export function setupWebSocket(server: Server): void {
  const wss = new WebSocketServer({ server, path: "/ws" });

  // Heartbeat interval
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      const meta = connections.get(ws);
      if (!meta) return;
      if (!meta.alive) {
        ws.terminate();
        return;
      }
      meta.alive = false;
      ws.ping();
    });
  }, 30000);

  wss.on("close", () => clearInterval(heartbeat));

  wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    const roomId = url.searchParams.get("room");
    const userName = url.searchParams.get("name") || "Anonymous";

    if (!roomId) {
      ws.close(4001, "Missing room parameter");
      return;
    }

    const connId = uuidv4();
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const user: UserPresence = { id: connId, name: userName, color };

    const meta: ConnMeta = { id: connId, roomId, user, alive: true };
    connections.set(ws, meta);

    try {
      const room = await roomManager.getOrCreateRoom(roomId);
      roomManager.addConnection(roomId, connId);
      roomManager.updateUserPresence(roomId, connId, user);

      // Send initial sync (Step 1)
      const doc = roomManager.getDoc(roomId)!;
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeSyncStep1(encoder, doc);
      ws.send(encoding.toUint8Array(encoder));

      // Send current users
      broadcastPresence(roomId, wss);

      ws.on("pong", () => {
        meta.alive = true;
      });

      ws.on("message", (data: Buffer) => {
        try {
          handleMessage(ws, wss, data, meta);
        } catch (err) {
          console.error(`[Room ${roomId}] Message error:`, err);
        }
      });

      ws.on("close", async () => {
        connections.delete(ws);
        roomManager.removeConnection(roomId, connId);
        broadcastPresence(roomId, wss);

        if (roomManager.getConnectionCount(roomId) === 0) {
          // Delay cleanup to allow reconnections
          setTimeout(() => roomManager.cleanupRoom(roomId), 5000);
        }
      });

      console.log(
        `[Room ${roomId}] User "${userName}" connected (${connId})`
      );
    } catch (err) {
      console.error(`[Room ${roomId}] Connection error:`, err);
      ws.close(4500, "Internal server error");
    }
  });
}

function handleMessage(
  ws: WebSocket,
  wss: WebSocketServer,
  data: Buffer,
  meta: ConnMeta
): void {
  const decoder = decoding.createDecoder(new Uint8Array(data));
  const msgType = decoding.readVarUint(decoder);
  const doc = roomManager.getDoc(meta.roomId);

  if (!doc) return;

  switch (msgType) {
    case MSG_SYNC: {
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      const syncType = syncProtocol.readSyncMessage(decoder, encoder, doc, null);

      if (encoding.length(encoder) > 1) {
        ws.send(encoding.toUint8Array(encoder));
      }

      // If it was a sync step 2 or update, broadcast to other clients
      if (syncType === 2) {
        const update = decoding.readVarUint8Array(
          decoding.createDecoder(new Uint8Array(data))
        );
        broadcastToRoom(meta.roomId, data, ws, wss);
      }
      break;
    }

    case MSG_AWARENESS: {
      broadcastToRoom(meta.roomId, data, ws, wss);
      break;
    }

    case MSG_PRESENCE: {
      const presenceData = JSON.parse(
        decoding.readVarString(decoder)
      );
      if (presenceData.cursor) {
        meta.user.cursor = presenceData.cursor;
        roomManager.updateUserPresence(meta.roomId, meta.id, meta.user);
        broadcastPresence(meta.roomId, wss);
      }
      break;
    }
  }
}

function broadcastToRoom(
  roomId: string,
  data: Buffer,
  exclude: WebSocket,
  wss: WebSocketServer
): void {
  wss.clients.forEach((client) => {
    if (client === exclude || client.readyState !== WebSocket.OPEN) return;
    const meta = connections.get(client);
    if (meta?.roomId === roomId) {
      client.send(data);
    }
  });
}

function broadcastPresence(
  roomId: string,
  wss: WebSocketServer
): void {
  const users = roomManager.getUsers(roomId);
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_PRESENCE);
  encoding.writeVarString(encoder, JSON.stringify(users));
  const msg = encoding.toUint8Array(encoder);

  wss.clients.forEach((client) => {
    if (client.readyState !== WebSocket.OPEN) return;
    const meta = connections.get(client);
    if (meta?.roomId === roomId) {
      client.send(msg);
    }
  });
}
