import express from "express";
import { z } from "zod";

const app = express();
const PORT = 3001;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const GroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
});

const MessageSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  userId: z.string(),
  content: z.string(),
  createdAt: z.string(),
});

type User = z.infer<typeof UserSchema>;
type Group = z.infer<typeof GroupSchema>;
type Message = z.infer<typeof MessageSchema>;

const users = [
  { id: "1", name: "Alice" },
  { id: "2", name: "Bob" },
  { id: "3", name: "Charlie" },
];

const groups: Group[] = [];
const messages: Message[] = [];

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/users", (req, res) => {
  res.json(users);
});

app.get("/groups", (req, res) => {
  res.json(groups);
});

app.post("/groups", (req, res) => {
  const CreateGroupSchema = z.object({ name: z.string() });
  const result = CreateGroupSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }
  const group: Group = {
    id: Date.now().toString(),
    name: result.data.name,
    createdAt: new Date().toISOString(),
  };
  groups.push(group);
  res.json(group);
});

app.get("/groups/:groupId/messages", (req, res) => {
  const { groupId } = req.params;
  const groupMessages = messages.filter((msg) => msg.groupId === groupId);
  res.json(groupMessages);
});

app.post("/groups/:groupId/messages", (req, res) => {
  const { groupId } = req.params;

  const CreateMessageSchema = z.object({
    userId: z.string(),
    content: z.string(),
  });

  const result = CreateMessageSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  const message: Message = {
    id: Date.now().toString(),
    groupId,
    userId: result.data.userId,
    content: result.data.content,
    createdAt: new Date().toISOString(),
  };

  messages.push(message);
  res.json(message);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
