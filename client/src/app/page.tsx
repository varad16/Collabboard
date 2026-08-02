"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

interface Board {
  id: string;
  name: string;
  updated_at: string;
  activeUsers: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function HomePage() {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[]>([]);
  const [joinId, setJoinId] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/boards`)
      .then((r) => r.json())
      .then(setBoards)
      .catch(console.error);
  }, []);

  const createBoard = async () => {
    try {
      const res = await fetch(`${API_URL}/api/boards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "New Board" }),
      });
      const board = await res.json();
      router.push(`/board/${board.id}`);
    } catch {
      // Fallback: generate client-side ID
      router.push(`/board/${uuidv4()}`);
    }
  };

  const joinBoard = () => {
    if (joinId.trim()) {
      router.push(`/board/${joinId.trim()}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold text-gray-900 mb-2">CollabBoard</h1>
      <p className="text-gray-500 mb-8">
        Real-time collaborative whiteboard
      </p>

      <div className="flex gap-4 mb-8">
        <button
          onClick={createBoard}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >
          Create New Board
        </button>

        <div className="flex gap-2">
          <input
            type="text"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            placeholder="Enter board ID..."
            className="px-4 py-3 border border-gray-300 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-blue-300"
            onKeyDown={(e) => e.key === "Enter" && joinBoard()}
          />
          <button
            onClick={joinBoard}
            className="px-6 py-3 bg-gray-800 text-white rounded-lg font-medium hover:bg-gray-900 transition-colors"
          >
            Join
          </button>
        </div>
      </div>

      {/* Recent boards */}
      {boards.length > 0 && (
        <div className="w-full max-w-2xl">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">
            Recent Boards
          </h2>
          <div className="grid gap-2">
            {boards.map((board) => (
              <button
                key={board.id}
                onClick={() => router.push(`/board/${board.id}`)}
                className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-300 transition-colors text-left"
              >
                <div>
                  <div className="font-medium text-gray-900">
                    {board.name}
                  </div>
                  <div className="text-xs text-gray-400">
                    {board.id.slice(0, 8)}... ·{" "}
                    {new Date(board.updated_at).toLocaleDateString()}
                  </div>
                </div>
                {board.activeUsers > 0 && (
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                    {board.activeUsers} online
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
