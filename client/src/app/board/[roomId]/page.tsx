"use client";

import React, { useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { useCollaboration } from "../../../hooks/useCollaboration";
import Whiteboard from "../../../components/Whiteboard";
import Toolbar, { Tool } from "../../../components/Toolbar";
import UserPresence, { RemoteCursors } from "../../../components/UserPresence";

export default function BoardPage() {
  const params = useParams();
  const roomId = params.roomId as string;

  const [userName] = useState(
    () => `User_${Math.random().toString(36).slice(2, 6)}`
  );
  const [activeTool, setActiveTool] = useState<Tool>("pen");
  const [activeColor, setActiveColor] = useState("#000000");
  const [strokeWidth, setStrokeWidth] = useState(3);

  const { doc, connected, users, sendCursorPosition } = useCollaboration({
    roomId,
    userName,
  });

  const handleUndo = useCallback(() => {
    const shapes = doc.getMap("shapes");
    const keys = Array.from(shapes.keys());
    if (keys.length > 0) {
      shapes.delete(keys[keys.length - 1]);
    }
  }, [doc]);

  const handleRedo = useCallback(() => {
    // Redo is handled by Yjs undo manager in a full implementation
  }, []);

  const handleClear = useCallback(() => {
    if (confirm("Clear the entire board?")) {
      const shapes = doc.getMap("shapes");
      shapes.forEach((_: any, key: string) => shapes.delete(key));
    }
  }, [doc]);

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <Toolbar
        activeTool={activeTool}
        activeColor={activeColor}
        strokeWidth={strokeWidth}
        onToolChange={setActiveTool}
        onColorChange={setActiveColor}
        onStrokeWidthChange={setStrokeWidth}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
      />

      <UserPresence users={users} connected={connected} />
      <RemoteCursors users={users} />

      <Whiteboard
        doc={doc}
        activeTool={activeTool}
        activeColor={activeColor}
        strokeWidth={strokeWidth}
        onCursorMove={sendCursorPosition}
      />
    </div>
  );
}
