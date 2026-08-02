import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { listBoards, ensureBoard } from "../services/database";
import { roomManager } from "../services/YjsRoomManager";

const router = Router();

// Create a new board
router.post("/", async (req: Request, res: Response) => {
  try {
    const id = uuidv4();
    const name = req.body.name || "Untitled Board";
    await ensureBoard(id, name);
    res.status(201).json({ id, name });
  } catch (err) {
    console.error("Error creating board:", err);
    res.status(500).json({ error: "Failed to create board" });
  }
});

// List recent boards
router.get("/", async (_req: Request, res: Response) => {
  try {
    const boards = await listBoards();
    const enriched = boards.map((b) => ({
      ...b,
      activeUsers: roomManager.getConnectionCount(b.id),
    }));
    res.json(enriched);
  } catch (err) {
    console.error("Error listing boards:", err);
    res.status(500).json({ error: "Failed to list boards" });
  }
});

// Get board info
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const users = roomManager.getUsers(id);
    const connectionCount = roomManager.getConnectionCount(id);
    res.json({ id, users, connectionCount });
  } catch (err) {
    console.error("Error getting board:", err);
    res.status(500).json({ error: "Failed to get board" });
  }
});

export default router;
