# CollabBoard: Real-Time Collaborative Whiteboard

A horizontally scalable, real-time collaborative whiteboard supporting 50+ concurrent users per room, built with CRDTs (Yjs) for conflict-free state synchronization and Redis Pub/Sub for cross-instance broadcast.

**Tech Stack:** TypeScript, Next.js 14, Node.js, WebSockets, Yjs (CRDT), Redis, PostgreSQL, Docker

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          Client (Next.js)                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │ Canvas   │  │ Toolbar  │  │ User Presence│  │ Room Manager     │  │
│  │(Fabric.js│  │ (Tools,  │  │ (Avatars,    │  │ (Create/Join)    │  │
│  │ Drawing) │  │  Colors) │  │  Cursors)    │  │                  │  │
│  └────┬─────┘  └──────────┘  └──────────────┘  └───────────────────┘  │
│       │              Yjs CRDT Doc (conflict-free merge)                │
└───────┼───────────────────────────────────────────────────────────────┘
        │ WebSocket (binary Yjs sync protocol)
        ▼
┌───────────────────────────────────────────────────────────────────┐
│                    Server Cluster (Node.js)                       │
│                                                                   │
│  ┌─────────────────┐          ┌─────────────────┐                │
│  │  Instance #1    │◄────────►│  Instance #2    │  ... (N)       │
│  │                 │  Redis   │                 │                │
│  │ • WS Handler    │  Pub/Sub │ • WS Handler    │                │
│  │ • Yjs Room Mgr  │◄────────►│ • Yjs Room Mgr  │                │
│  │ • Sync Protocol │          │ • Sync Protocol │                │
│  └────────┬────────┘          └────────┬────────┘                │
│           │                            │                         │
│           ▼                            ▼                         │
│  ┌─────────────────────────────────────────────┐                │
│  │              Redis (Pub/Sub)                 │                │
│  │  • Room channel broadcast                   │                │
│  │  • Awareness/cursor sync                    │                │
│  │  • < 5ms cross-instance latency             │                │
│  └─────────────────────────────────────────────┘                │
│           │                                                      │
│           ▼                                                      │
│  ┌─────────────────────────────────────────────┐                │
│  │           PostgreSQL (Persistence)           │                │
│  │  • Board snapshots (every 30s)              │                │
│  │  • Auto-restore on reconnect               │                │
│  │  • Keeps latest 10 snapshots per board      │                │
│  └─────────────────────────────────────────────┘                │
└───────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
User draws shape
       │
       ▼
Yjs Doc mutation (local CRDT)
       │
       ├──► Canvas re-render (instant, local)
       │
       ▼
WebSocket → Server
       │
       ├──► Yjs update applied to server doc
       │
       ▼
Redis Pub/Sub broadcast
       │
       ├──► Instance #2 receives update
       │         │
       │         ▼
       │    Forward to local WebSocket clients
       │
       ▼
PostgreSQL snapshot (periodic)
```

---

## UI Layout

```
┌────────────────────────────────────────────────────────────────┐
│ ┌──────────────────────────────────────────────┐ ┌──────────┐ │
│ │ ☝️  ✏️  ⬜  ⭕  T  🧹 │ 🎨🎨🎨 │ ▬▬ │ ↩ ↪ 🗑 │ │ 🟢 3 👤 │ │
│ └──────────────────────────────────────────────┘ └──────────┘ │
│                                                                │
│                    ┌─────────────────┐                         │
│                    │                 │                          │
│         ╭───╮      │    Rectangle    │                         │
│        (     )     │    drawn by     │       ✏️ ~~~ freehand   │
│         ╰───╯      │    User A       │            drawing      │
│        circle      │                 │                          │
│                    └─────────────────┘    🔵 User B             │
│                                          │ (remote cursor)     │
│    📝 "Hello!"                            ▼                     │
│     text label                                                 │
│                                                                │
│  ┌──── grid background (20px) ─────────────────────────────┐  │
│  │                                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘
```

```
┌───────────────────── Home Page ──────────────────────┐
│                                                       │
│                   CollabBoard                         │
│          Real-time collaborative whiteboard            │
│                                                       │
│    [ Create New Board ]   [ Enter board ID... ][Join] │
│                                                       │
│    Recent Boards                                      │
│    ┌─────────────────────────────────────────────┐    │
│    │ 📋 Project Brainstorm   a3f8c2...  Jul 30  │    │
│    │                                   🟢 2 online│   │
│    ├─────────────────────────────────────────────┤    │
│    │ 📋 Sprint Retro         d91b7e...  Jul 28  │    │
│    └─────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────┘
```

---

## Quick Start

```bash
docker-compose up --build

# Frontend: http://localhost:3000
# Backend:  http://localhost:4000
```

## Development

```bash
# Server
cd server && npm install && npm run dev

# Client
cd client && npm install && npm run dev
```

## Key Features

- **CRDT sync** — Yjs docs merge conflict-free with sub-100ms propagation
- **Drawing tools** — Pen, rectangle, circle, text, eraser, color picker, undo/redo
- **Room system** — Create/join rooms via shareable links
- **Live cursors** — See remote users' cursors and selections in real-time
- **Horizontal scaling** — Redis Pub/Sub broadcasts across N server instances
- **Persistent snapshots** — Board state saved to PostgreSQL every 30s, auto-restored on reconnect
