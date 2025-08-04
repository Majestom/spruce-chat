import express from "express";
import cors from "cors";
import { z } from "zod";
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
  const CreateGroupWithUserSchema = z.object({
    name: z.string(),
    creatorUserId: z.string(),
  });

  const result = CreateGroupWithUserSchema.safeParse(req.body);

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

    await db.query(
      "INSERT INTO user_groups (user_id, group_id, joined_at) VALUES ($1, $2, $3)",
      [result.data.creatorUserId, id, createdAt]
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
      "SELECT * FROM messages WHERE group_id = $1 ORDER BY server_timestamp",
      [groupId]
    );

    res.json(
      result.rows.map((row) => ({
        id: row.id,
        groupId: row.group_id,
        userId: row.user_id,
        content: row.content,
        createdAt: row.created_at.toISOString(),
        clientTimestamp: row.client_timestamp?.toISOString(),
        serverTimestamp: row.server_timestamp?.toISOString(),
        syncStatus: row.sync_status,
        localSequence: row.local_sequence,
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
    messageId: z.string().optional(),
    clientTimestamp: z.string().optional(),
  });

  const result = CreateMessageSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  try {
    const id = result.data.messageId || Date.now().toString();
    const serverTimestamp = new Date();
    const clientTimestamp = result.data.clientTimestamp
      ? new Date(result.data.clientTimestamp)
      : null;

    await db.query(
      "INSERT INTO messages (id, group_id, user_id, content, client_timestamp, server_timestamp, sync_status, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        id,
        groupId,
        result.data.userId,
        result.data.content,
        clientTimestamp,
        serverTimestamp,
        "synced",
        serverTimestamp,
      ]
    );

    res.json({
      id,
      groupId,
      userId: result.data.userId,
      content: result.data.content,
      createdAt: serverTimestamp.toISOString(),
      clientTimestamp: result.data.clientTimestamp,
      serverTimestamp: serverTimestamp.toISOString(),
      syncStatus: "synced",
    });
  } catch (error) {
    console.error("Error creating message:", error);
    res.status(500).json({ error: "Failed to create message" });
  }
});

app.post("/groups/:groupId/join", async (req, res) => {
  const { groupId } = req.params;

  const JoinGroupSchema = z.object({
    userId: z.string(),
  });

  const result = JoinGroupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  try {
    const groupCheck = await db.query("SELECT id FROM groups WHERE id = $1", [
      groupId,
    ]);

    if (groupCheck.rows.length === 0) {
      return res.status(404).json({ error: "Group not found" });
    }

    const existingMembership = await db.query(
      "SELECT * FROM user_groups WHERE user_id = $1 AND group_id = $2",
      [result.data.userId, groupId]
    );

    if (existingMembership.rows.length > 0) {
      return res
        .status(400)
        .json({ error: "User already a member of this group" });
    }

    const joinedAt = new Date();
    await db.query(
      "INSERT INTO user_groups (user_id, group_id, joined_at) VALUES ($1, $2, $3)",
      [result.data.userId, groupId, joinedAt]
    );

    res.json({
      message: "Successfully joined group",
      userId: result.data.userId,
      groupId,
      joinedAt: joinedAt.toISOString(),
    });
  } catch (error) {
    console.error("Error joining group:", error);
    res.status(500).json({ error: "Failed to join group" });
  }
});

app.get("/groups/:groupId/members", async (req, res) => {
  const { groupId } = req.params;

  try {
    const result = await db.query(
      `SELECT u.id, u.name, ug.joined_at 
       FROM users u 
       JOIN user_groups ug ON u.id = ug.user_id 
       WHERE ug.group_id = $1 
       ORDER BY ug.joined_at`,
      [groupId]
    );

    res.json(
      result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        joinedAt: row.joined_at.toISOString(),
      }))
    );
  } catch (error) {
    console.error("Error fetching group members:", error);
    res.status(500).json({ error: "Failed to fetch group members" });
  }
});

app.post("/sync/upload", async (req, res) => {
  const UploadSyncSchema = z.object({
    userId: z.string(),
    actions: z.array(
      z.object({
        id: z.string(),
        type: z.string(),
        payload: z.any(),
        clientTimestamp: z.string(),
      })
    ),
  });

  const result = UploadSyncSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  const processedActions = [];
  const failedActions = [];

  try {
    for (const action of result.data.actions) {
      try {
        let processedAction = null;

        if (action.type === "SEND_MESSAGE") {
          const { messageId, groupId, userId, content, clientTimestamp } =
            action.payload;

          const serverTimestamp = new Date();
          const clientTime = new Date(clientTimestamp);

          await db.query(
            "INSERT INTO messages (id, group_id, user_id, content, client_timestamp, server_timestamp, sync_status, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING",
            [
              messageId,
              groupId,
              userId,
              content,
              clientTime,
              serverTimestamp,
              "synced",
              serverTimestamp,
            ]
          );

          processedAction = {
            id: action.id,
            type: action.type,
            result: {
              messageId,
              serverTimestamp: serverTimestamp.toISOString(),
              syncStatus: "synced",
            },
          };
        } else if (action.type === "JOIN_GROUP") {
          const { groupId, userId } = action.payload;
          const joinedAt = new Date();

          await db.query(
            "INSERT INTO user_groups (user_id, group_id, joined_at) VALUES ($1, $2, $3) ON CONFLICT (user_id, group_id) DO NOTHING",
            [userId, groupId, joinedAt]
          );

          processedAction = {
            id: action.id,
            type: action.type,
            result: {
              groupId,
              userId,
              joinedAt: joinedAt.toISOString(),
            },
          };
        }

        if (processedAction) {
          processedActions.push(processedAction);
        }
      } catch (actionError) {
        console.error(`Failed to process action ${action.id}:`, actionError);
        failedActions.push({
          id: action.id,
          error: `Failed to process ${action.type}`,
        });
      }
    }

    res.json({
      processedActions,
      failedActions,
      serverTimestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error processing sync upload:", error);
    res.status(500).json({ error: "Failed to process sync upload" });
  }
});

app.post("/sync/download", async (req, res) => {
  const DownloadSyncSchema = z.object({
    userId: z.string(),
    lastSyncTimestamp: z.string().optional(),
    groupIds: z.array(z.string()).optional(),
  });

  const result = DownloadSyncSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  try {
    const { userId, lastSyncTimestamp, groupIds } = result.data;
    const syncTime = lastSyncTimestamp
      ? new Date(lastSyncTimestamp)
      : new Date(0);

    const userGroupsQuery =
      groupIds && groupIds.length > 0
        ? await db.query(
            "SELECT group_id FROM user_groups WHERE user_id = $1 AND group_id = ANY($2)",
            [userId, groupIds]
          )
        : await db.query(
            "SELECT group_id FROM user_groups WHERE user_id = $1",
            [userId]
          );

    const memberGroupIds = userGroupsQuery.rows.map((row) => row.group_id);

    if (memberGroupIds.length === 0) {
      return res.json({
        messages: [],
        groupChanges: [],
        serverTimestamp: new Date().toISOString(),
      });
    }

    const messagesQuery = await db.query(
      `SELECT * FROM messages 
       WHERE group_id = ANY($1) 
       AND server_timestamp > $2 
       ORDER BY server_timestamp ASC`,
      [memberGroupIds, syncTime]
    );

    const messages = messagesQuery.rows.map((row) => ({
      id: row.id,
      groupId: row.group_id,
      userId: row.user_id,
      content: row.content,
      createdAt: row.created_at.toISOString(),
      clientTimestamp: row.client_timestamp?.toISOString(),
      serverTimestamp: row.server_timestamp?.toISOString(),
      syncStatus: row.sync_status,
      localSequence: row.local_sequence,
    }));

    const groupChangesQuery = await db.query(
      `SELECT ug.*, g.name as group_name 
       FROM user_groups ug
       JOIN groups g ON ug.group_id = g.id
       WHERE ug.group_id = ANY($1) 
       AND ug.joined_at > $2
       ORDER BY ug.joined_at ASC`,
      [memberGroupIds, syncTime]
    );

    const groupChanges = groupChangesQuery.rows.map((row) => ({
      type: "USER_JOINED_GROUP",
      groupId: row.group_id,
      groupName: row.group_name,
      userId: row.user_id,
      timestamp: row.joined_at.toISOString(),
    }));

    res.json({
      messages,
      groupChanges,
      serverTimestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error processing sync download:", error);
    res.status(500).json({ error: "Failed to process sync download" });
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
    await db.query("DELETE FROM user_groups WHERE group_id = $1", [groupId]);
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
