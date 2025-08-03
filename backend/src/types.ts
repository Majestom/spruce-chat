import { z } from "zod";

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export const GroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
});

export const MessageSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  userId: z.string(),
  content: z.string(),
  createdAt: z.string(),
});

export const CreateGroupSchema = z.object({ name: z.string() });

export type User = z.infer<typeof UserSchema>;
export type Group = z.infer<typeof GroupSchema>;
export type Message = z.infer<typeof MessageSchema>;
