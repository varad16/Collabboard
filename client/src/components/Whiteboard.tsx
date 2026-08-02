"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import * as Y from "yjs";
import { Tool } from "./Toolbar";

interface Shape {
  id: string;
  type: "path" | "rectangle" | "circle" | "text";
  points?: number[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  text?: string;
  color: string;
  strokeWidth: number;
}

interface WhiteboardProps {
  doc: Y.Doc;
  activeTool: Tool;
  activeColor: string;
  strokeWidth: number;
  onCursorMove: (x: number, y: number) => void;
}

export default function Whiteboard({
  doc,
  activeTool,
  activeColor,
  strokeWidth,
  onCursorMove,
}: WhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const currentPath = useRef<number[]>([]);
  const startPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [, forceRender] = useState(0);

  const shapesMap = doc.getMap("shapes");

  // Re-render when Yjs doc updates
  useEffect(() => {
    const observer = () => forceRender((n) => n + 1);
    shapesMap.observe(observer);
    return () => shapesMap.unobserve(observer);
  }, [shapesMap]);

  // Draw all shapes
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw checkerboard background
    ctx.fillStyle = "#fafafa";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#eee";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Draw shapes from Yjs
    shapesMap.forEach((yShape: any) => {
      const shape: Shape =
        yShape instanceof Y.Map ? yShape.toJSON() : yShape;
      drawShape(ctx, shape);
    });

    // Draw current path being drawn
    if (isDrawing.current && currentPath.current.length > 2) {
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(currentPath.current[0], currentPath.current[1]);
      for (let i = 2; i < currentPath.current.length; i += 2) {
        ctx.lineTo(currentPath.current[i], currentPath.current[i + 1]);
      }
      ctx.stroke();
    }
  }, [shapesMap, activeColor, strokeWidth]);

  useEffect(() => {
    draw();
    const handleResize = () => draw();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [draw]);

  function drawShape(ctx: CanvasRenderingContext2D, shape: Shape) {
    ctx.strokeStyle = shape.color;
    ctx.fillStyle = shape.color;
    ctx.lineWidth = shape.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (shape.type) {
      case "path":
        if (!shape.points || shape.points.length < 4) return;
        ctx.beginPath();
        ctx.moveTo(shape.points[0], shape.points[1]);
        for (let i = 2; i < shape.points.length; i += 2) {
          ctx.lineTo(shape.points[i], shape.points[i + 1]);
        }
        ctx.stroke();
        break;

      case "rectangle":
        ctx.strokeRect(
          shape.x || 0,
          shape.y || 0,
          shape.width || 0,
          shape.height || 0
        );
        break;

      case "circle":
        ctx.beginPath();
        ctx.arc(
          shape.x || 0,
          shape.y || 0,
          shape.radius || 0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        break;

      case "text":
        ctx.font = `${shape.strokeWidth * 4}px sans-serif`;
        ctx.fillText(shape.text || "", shape.x || 0, shape.y || 0);
        break;
    }
  }

  const generateId = () =>
    `shape_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool === "select") return;
    isDrawing.current = true;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    startPos.current = { x, y };
    currentPath.current = [x, y];
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    onCursorMove(x, y);

    if (!isDrawing.current) return;

    if (activeTool === "pen" || activeTool === "eraser") {
      currentPath.current.push(x, y);
      draw();
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!isDrawing.current) return;
    isDrawing.current = false;

    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = generateId();

    switch (activeTool) {
      case "pen": {
        if (currentPath.current.length < 4) break;
        shapesMap.set(id, {
          id,
          type: "path",
          points: [...currentPath.current],
          color: activeColor,
          strokeWidth,
        });
        break;
      }
      case "eraser": {
        if (currentPath.current.length < 4) break;
        shapesMap.set(id, {
          id,
          type: "path",
          points: [...currentPath.current],
          color: "#fafafa",
          strokeWidth: strokeWidth * 3,
        });
        break;
      }
      case "rectangle": {
        const w = x - startPos.current.x;
        const h = y - startPos.current.y;
        shapesMap.set(id, {
          id,
          type: "rectangle",
          x: Math.min(startPos.current.x, x),
          y: Math.min(startPos.current.y, y),
          width: Math.abs(w),
          height: Math.abs(h),
          color: activeColor,
          strokeWidth,
        });
        break;
      }
      case "circle": {
        const dx = x - startPos.current.x;
        const dy = y - startPos.current.y;
        const radius = Math.sqrt(dx * dx + dy * dy);
        shapesMap.set(id, {
          id,
          type: "circle",
          x: startPos.current.x,
          y: startPos.current.y,
          radius,
          color: activeColor,
          strokeWidth,
        });
        break;
      }
      case "text": {
        const text = prompt("Enter text:");
        if (text) {
          shapesMap.set(id, {
            id,
            type: "text",
            x: startPos.current.x,
            y: startPos.current.y,
            text,
            color: activeColor,
            strokeWidth,
          });
        }
        break;
      }
    }

    currentPath.current = [];
    draw();
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ cursor: activeTool === "select" ? "default" : "crosshair" }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        if (isDrawing.current) {
          isDrawing.current = false;
          currentPath.current = [];
        }
      }}
    />
  );
}
