"use client";

import React from "react";
import { RemoteUser } from "../hooks/useCollaboration";

interface UserPresenceProps {
  users: RemoteUser[];
  connected: boolean;
}

export default function UserPresence({ users, connected }: UserPresenceProps) {
  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="flex items-center gap-2 bg-white rounded-xl shadow-lg border border-gray-200 px-4 py-2">
        {/* Connection status */}
        <div
          className={`w-2 h-2 rounded-full ${
            connected ? "bg-green-500" : "bg-red-500"
          }`}
        />
        <span className="text-xs text-gray-500">
          {connected ? "Connected" : "Reconnecting..."}
        </span>

        {/* User avatars */}
        <div className="flex -space-x-2 ml-2">
          {users.slice(0, 8).map((user) => (
            <div
              key={user.id}
              title={user.name}
              className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-white text-xs font-medium"
              style={{ backgroundColor: user.color }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
          ))}
          {users.length > 8 && (
            <div className="w-7 h-7 rounded-full border-2 border-white bg-gray-400 flex items-center justify-center text-white text-xs">
              +{users.length - 8}
            </div>
          )}
        </div>

        <span className="text-xs text-gray-400 ml-1">
          {users.length} online
        </span>
      </div>
    </div>
  );
}

// Floating remote cursors rendered on the canvas
export function RemoteCursors({ users }: { users: RemoteUser[] }) {
  return (
    <>
      {users
        .filter((u) => u.cursor)
        .map((user) => (
          <div key={user.id}>
            <div
              className="cursor-dot"
              style={{
                left: user.cursor!.x,
                top: user.cursor!.y,
                backgroundColor: user.color,
              }}
            />
            <div
              className="cursor-label"
              style={{
                left: user.cursor!.x,
                top: user.cursor!.y,
                backgroundColor: user.color,
              }}
            >
              {user.name}
            </div>
          </div>
        ))}
    </>
  );
}
