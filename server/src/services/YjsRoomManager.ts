import * as Y from "yjs";
import { v4 as uuidv4 } from "uuid";
import {
  saveSnapshot,
  loadLatestSnapshot,
  ensureBoard,
} from "./database";
import {
  subscribeToRoom,
  unsubscribeFromRoom,
  publishDocUpdate,
  publishAwarenessUpdate,
  onDocUpdate,
  onAwarenessUpdate,
} from "./redis";

export interface UserPresence {
  id: string;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
}

interface Room {
  doc: Y.Doc;
  users: Map<string, UserPresence>;
  snapshotTimer: NodeJS.Timeout | null;
  connections: Set<string>; // WebSocket connection IDs on this instance
}

const SNAPSHOT_INTERVAL =
  parseInt(process.env.SNAPSHOT_INTERVAL_MS || "30000", 10);
const INSTANCE_ID = uuidv4(); // Unique ID for this server instance

class YjsRoomManager {
  private rooms: Map<string, Room> = new Map();

  constructor() {
    // Handle doc updates from other instances via Redis
    onDocUpdate((roomId, data, senderId) => {
      if (senderId === INSTANCE_ID) return; // Ignore own broadcasts
      const room = this.rooms.get(roomId);
      if (!room) return;
      Y.applyUpdate(room.doc, data);
    });

    onAwarenessUpdate((roomId, data, senderId) => {
      if (senderId === INSTANCE_ID) return;
      // Forward awareness to local connections
      const room = this.rooms.get(roomId);
      if (!room) return;
      // Awareness is handled by broadcasting to local WebSocket clients
    });
  }

  async getOrCreateRoom(roomId: string): Promise<Room> {
    if (this.rooms.has(roomId)) {
      return this.rooms.get(roomId)!;
    }

    await ensureBoard(roomId);

    const doc = new Y.Doc();

    // Initialize shared types
    doc.getMap("shapes");     // Drawing shapes
    doc.getArray("layers");   // Layer ordering
    doc.getMap("metadata");   // Board metadata

    // Load existing snapshot
    const snapshot = await loadLatestSnapshot(roomId);
    if (snapshot) {
      Y.applyUpdate(doc, new Uint8Array(snapshot));
      console.log(`[Room ${roomId}] Restored from snapshot`);
    }

    // Listen for doc updates → broadcast via Redis
    doc.on("update", (update: Uint8Array) => {
      publishDocUpdate(roomId, update, INSTANCE_ID);
    });

    // Subscribe to Redis channels for this room
    await subscribeToRoom(roomId);

    // Periodic snapshot persistence
    const snapshotTimer = setInterval(async () => {
      await this.persistSnapshot(roomId);
    }, SNAPSHOT_INTERVAL);

    const room: Room = {
      doc,
      users: new Map(),
      snapshotTimer,
      connections: new Set(),
    };

    this.rooms.set(roomId, room);
    console.log(`[Room ${roomId}] Created on instance ${INSTANCE_ID}`);
    return room;
  }

  async persistSnapshot(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const state = Y.encodeStateAsUpdate(room.doc);
    await saveSnapshot(roomId, Buffer.from(state));
    console.log(
      `[Room ${roomId}] Snapshot saved (${state.byteLength} bytes)`
    );
  }

  addConnection(roomId: string, connId: string): void {
    const room = this.rooms.get(roomId);
    if (room) room.connections.add(connId);
  }

  removeConnection(roomId: string, connId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.connections.delete(connId);
    room.users.delete(connId);
  }

  async cleanupRoom(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) return;

    if (room.connections.size > 0) return; // Still has local connections

    // Persist final snapshot
    await this.persistSnapshot(roomId);

    if (room.snapshotTimer) clearInterval(room.snapshotTimer);
    await unsubscribeFromRoom(roomId);
    room.doc.destroy();
    this.rooms.delete(roomId);
    console.log(`[Room ${roomId}] Cleaned up`);
  }

  getDoc(roomId: string): Y.Doc | undefined {
    return this.rooms.get(roomId)?.doc;
  }

  getUsers(roomId: string): UserPresence[] {
    const room = this.rooms.get(roomId);
    return room ? Array.from(room.users.values()) : [];
  }

  updateUserPresence(
    roomId: string,
    connId: string,
    presence: UserPresence
  ): void {
    const room = this.rooms.get(roomId);
    if (room) {
      room.users.set(connId, presence);
      publishAwarenessUpdate(
        roomId,
        Buffer.from(JSON.stringify({ type: "presence", users: this.getUsers(roomId) })),
        INSTANCE_ID
      );
    }
  }

  getConnectionCount(roomId: string): number {
    return this.rooms.get(roomId)?.connections.size || 0;
  }

  getInstanceId(): string {
    return INSTANCE_ID;
  }
}

export const roomManager = new YjsRoomManager();
