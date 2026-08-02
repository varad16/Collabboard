import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// Separate connections for pub and sub (Redis requirement)
const publisher = new Redis(REDIS_URL);
const subscriber = new Redis(REDIS_URL);

const CHANNEL_PREFIX = "collabboard:room:";
const AWARENESS_PREFIX = "collabboard:awareness:";

type MessageHandler = (roomId: string, data: Buffer, senderId: string) => void;
type AwarenessHandler = (roomId: string, data: Buffer, senderId: string) => void;

let docHandler: MessageHandler | null = null;
let awarenessHandler: AwarenessHandler | null = null;

subscriber.on("messageBuffer", (channel: Buffer, message: Buffer) => {
  const channelStr = channel.toString();
  // Parse: first 36 bytes = senderId (UUID), rest = payload
  const senderId = message.subarray(0, 36).toString();
  const payload = message.subarray(36);

  if (channelStr.startsWith(AWARENESS_PREFIX)) {
    const roomId = channelStr.slice(AWARENESS_PREFIX.length);
    awarenessHandler?.(roomId, payload, senderId);
  } else if (channelStr.startsWith(CHANNEL_PREFIX)) {
    const roomId = channelStr.slice(CHANNEL_PREFIX.length);
    docHandler?.(roomId, payload, senderId);
  }
});

export function onDocUpdate(handler: MessageHandler) {
  docHandler = handler;
}

export function onAwarenessUpdate(handler: AwarenessHandler) {
  awarenessHandler = handler;
}

export async function subscribeToRoom(roomId: string): Promise<void> {
  await subscriber.subscribe(
    `${CHANNEL_PREFIX}${roomId}`,
    `${AWARENESS_PREFIX}${roomId}`
  );
}

export async function unsubscribeFromRoom(roomId: string): Promise<void> {
  await subscriber.unsubscribe(
    `${CHANNEL_PREFIX}${roomId}`,
    `${AWARENESS_PREFIX}${roomId}`
  );
}

export function publishDocUpdate(
  roomId: string,
  update: Uint8Array,
  senderId: string
): void {
  const header = Buffer.from(senderId);
  const payload = Buffer.concat([header, Buffer.from(update)]);
  publisher.publish(`${CHANNEL_PREFIX}${roomId}`, payload);
}

export function publishAwarenessUpdate(
  roomId: string,
  update: Uint8Array,
  senderId: string
): void {
  const header = Buffer.from(senderId);
  const payload = Buffer.concat([header, Buffer.from(update)]);
  publisher.publish(`${AWARENESS_PREFIX}${roomId}`, payload);
}

export { publisher, subscriber };
