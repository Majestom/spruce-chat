import axios from "axios";
import type { User, Group, Message } from "./types";

const API_BASE = "http://localhost:3001";

export const api = {
  getUsers: () => axios.get<User[]>(`${API_BASE}/users`),

  getGroups: () => axios.get<Group[]>(`${API_BASE}/groups`),

  createGroup: (name: string, creatorUserId: string) =>
    axios.post<Group>(`${API_BASE}/groups`, { name, creatorUserId }),

  getMessages: (groupId: string) =>
    axios.get<Message[]>(`${API_BASE}/groups/${groupId}/messages`),

  sendMessage: (groupId: string, userId: string, content: string, messageId?: string, clientTimestamp?: string) =>
    axios.post<Message>(`${API_BASE}/groups/${groupId}/messages`, {
      userId,
      content,
      messageId,
      clientTimestamp,
    }),

  deleteGroup: (groupId: string) =>
    axios.delete(`${API_BASE}/groups/${groupId}`),

  joinGroup: (groupId: string, userId: string) =>
    axios.post(`${API_BASE}/groups/${groupId}/join`, { userId }),

  getGroupMembers: (groupId: string) =>
    axios.get(`${API_BASE}/groups/${groupId}/members`),

  syncUpload: (userId: string, actions: Array<{id: string, type: string, payload: unknown, clientTimestamp: string}>) =>
    axios.post(`${API_BASE}/sync/upload`, { userId, actions }),

  syncDownload: (userId: string, lastSyncTimestamp?: string, groupIds?: string[]) =>
    axios.post(`${API_BASE}/sync/download`, { userId, lastSyncTimestamp, groupIds }),
};
