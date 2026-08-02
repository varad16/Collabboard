"use client";

import React from "react";

export type Tool = "pen" | "rectangle" | "circle" | "text" | "eraser" | "select";

interface ToolbarProps {
  activeTool: Tool;
  activeColor: string;
  strokeWidth: number;
  onToolChange: (tool: Tool) => void;
  onColorChange: (color: string) => void;
  onStrokeWidthChange: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: "select", label: "Select", icon: "☝️" },
  { id: "pen", label: "Pen", icon: "✏️" },
  { id: "rectangle", label: "Rectangle", icon: "⬜" },
  { id: "circle", label: "Circle", icon: "⭕" },
  { id: "text", label: "Text", icon: "T" },
  { id: "eraser", label: "Eraser", icon: "🧹" },
];

const COLORS = [
  "#000000", "#FF6B6B", "#4ECDC4", "#45B7D1",
  "#96CEB4", "#FFEAA7", "#DDA0DD", "#FF8C42",
  "#6C5CE7", "#FFFFFF",
];

export default function Toolbar({
  activeTool,
  activeColor,
  strokeWidth,
  onToolChange,
  onColorChange,
  onStrokeWidthChange,
  onUndo,
  onRedo,
  onClear,
}: ToolbarProps) {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-white rounded-xl shadow-lg border border-gray-200 px-4 py-2">
      {/* Tool buttons */}
      <div className="flex gap-1 border-r border-gray-200 pr-3">
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            title={tool.label}
            onClick={() => onToolChange(tool.id)}
            className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm transition-colors ${
              activeTool === tool.id
                ? "bg-blue-100 text-blue-700"
                : "hover:bg-gray-100 text-gray-600"
            }`}
          >
            {tool.icon}
          </button>
        ))}
      </div>

      {/* Color picker */}
      <div className="flex gap-1 border-r border-gray-200 pr-3">
        {COLORS.map((color) => (
          <button
            key={color}
            onClick={() => onColorChange(color)}
            className={`w-6 h-6 rounded-full border-2 transition-transform ${
              activeColor === color
                ? "border-blue-500 scale-110"
                : "border-gray-300"
            }`}
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      {/* Stroke width */}
      <div className="flex items-center gap-2 border-r border-gray-200 pr-3">
        <input
          type="range"
          min="1"
          max="20"
          value={strokeWidth}
          onChange={(e) => onStrokeWidthChange(Number(e.target.value))}
          className="w-20 h-1 accent-blue-500"
        />
        <span className="text-xs text-gray-500 w-4">{strokeWidth}</span>
      </div>

      {/* Actions */}
      <div className="flex gap-1">
        <button
          onClick={onUndo}
          title="Undo"
          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600"
        >
          ↩
        </button>
        <button
          onClick={onRedo}
          title="Redo"
          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-600"
        >
          ↪
        </button>
        <button
          onClick={onClear}
          title="Clear"
          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-red-50 text-red-500"
        >
          🗑
        </button>
      </div>
    </div>
  );
}
