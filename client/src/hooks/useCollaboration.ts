import { useEffect, useRef, useState, useCallback } from "react";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_PRESENCE = 3;

export interface RemoteUser {
  id: string;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
}

interface UseCollaborationOpts {
  roomId: string;
  userName: string;
}

export function useCollaboration({ roomId, userName }: UseCollaborationOpts) {
  const docRef = useRef<Y.Doc>(new Y.Doc());
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [users, setUsers] = useState<RemoteUser[]>([]);
  const reconnectTimer = useRef<NodeJS.Timeout>();

  const connect = useCallback(() => {
    const wsUrl =
      process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000";
    const ws = new WebSocket(
      `${wsUrl}/ws?room=${roomId}&name=${encodeURIComponent(userName)}`
    );
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log(`Connected to room ${roomId}`);
    };

    ws.onmessage = (event) => {
      const data = new Uint8Array(event.data);
      const decoder = decoding.createDecoder(data);
      const msgType = decoding.readVarUint(decoder);

      switch (msgType) {
        case MSG_SYNC: {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_SYNC);
          syncProtocol.readSyncMessage(
            decoder,
            encoder,
            docRef.current,
            null
          );
          if (encoding.length(encoder) > 1) {
            ws.send(encoding.toUint8Array(encoder));
          }
          break;
        }
        case MSG_PRESENCE: {
          const presenceStr = decoding.readVarString(decoder);
          const remoteUsers: RemoteUser[] = JSON.parse(presenceStr);
          setUsers(remoteUsers);
          break;
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      // Auto reconnect after 2s
      reconnectTimer.current = setTimeout(connect, 2000);
    };

    ws.onerror = () => ws.close();

    // Observe local doc changes → send to server
    const updateHandler = (update: Uint8Array, origin: any) => {
      if (origin === "remote") return;
      if (ws.readyState !== WebSocket.OPEN) return;
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      ws.send(encoding.toUint8Array(encoder));
    };

    docRef.current.on("update", updateHandler);

    return () => {
      docRef.current.off("update", updateHandler);
    };
  }, [roomId, userName]);

  useEffect(() => {
    const cleanup = connect();
    return () => {
      cleanup?.();
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const sendCursorPosition = useCallback(
    (x: number, y: number) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_PRESENCE);
      encoding.writeVarString(
        encoder,
        JSON.stringify({ cursor: { x, y } })
      );
      ws.send(encoding.toUint8Array(encoder));
    },
    []
  );

  return {
    doc: docRef.current,
    connected,
    users,
    sendCursorPosition,
  };
}
