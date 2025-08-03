import express from "express";
import cors from "cors";
import { z } from "zod";
import { CreateGroupSchema } from "./types";
import { db, initializeDatabase } from "./database";

const app = express();
const PORT = 3001;

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

initializeDatabase();

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/users", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM users ORDER BY name");
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

app.get("/groups", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM groups ORDER BY created_at");
    res.json(
      result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        createdAt: row.created_at.toISOString(),
      }))
    );
  } catch (error) {
    console.error("Error fetching groups:", error);
    res.status(500).json({ error: "Failed to fetch groups" });
  }
});

app.post("/groups", async (req, res) => {
  const result = CreateGroupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  try {
    const id = Date.now().toString();
    const createdAt = new Date();

    await db.query(
      "INSERT INTO groups (id, name, created_at) VALUES ($1, $2, $3)",
      [id, result.data.name, createdAt]
    );

    res.json({
      id,
      name: result.data.name,
      createdAt: createdAt.toISOString(),
    });
  } catch (error) {
    console.error("Error creating group:", error);
    res.status(500).json({ error: "Failed to create group" });
  }
});

app.get("/groups/:groupId/messages", async (req, res) => {
  const { groupId } = req.params;

  try {
    const result = await db.query(
      "SELECT * FROM messages WHERE group_id = $1 ORDER BY created_at",
      [groupId]
    );

    res.json(
      result.rows.map((row) => ({
        id: row.id,
        groupId: row.group_id,
        userId: row.user_id,
        content: row.content,
        createdAt: row.created_at.toISOString(),
      }))
    );
  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

app.post("/groups/:groupId/messages", async (req, res) => {
  const { groupId } = req.params;

  const CreateMessageSchema = z.object({
    userId: z.string(),
    content: z.string(),
  });

  const result = CreateMessageSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  try {
    const id = Date.now().toString();
    const createdAt = new Date();

    await db.query(
      "INSERT INTO messages (id, group_id, user_id, content, created_at) VALUES ($1, $2, $3, $4, $5)",
      [id, groupId, result.data.userId, result.data.content, createdAt]
    );

    res.json({
      id,
      groupId,
      userId: result.data.userId,
      content: result.data.content,
      createdAt: createdAt.toISOString(),
    });
  } catch (error) {
    console.error("Error creating message:", error);
    res.status(500).json({ error: "Failed to create message" });
  }
});

app.delete("/groups/:groupId", async (req, res) => {
  const { groupId } = req.params;

  try {
    const groupCheck = await db.query("SELECT id FROM groups WHERE id = $1", [
      groupId,
    ]);

    if (groupCheck.rows.length === 0) {
      return res.status(404).json({ error: "Group not found" });
    }

    await db.query("DELETE FROM messages WHERE group_id = $1", [groupId]);

    await db.query("DELETE FROM groups WHERE id = $1", [groupId]);

    res.json({ message: "Group deleted successfully", groupId });
  } catch (error) {
    console.error("Error deleting group:", error);
    res.status(500).json({ error: "Failed to delete group" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
