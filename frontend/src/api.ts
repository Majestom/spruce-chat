import axios from "axios";
import type { User, Group, Message } from "../../types/index.js";

const API_BASE = "http://localhost:3001";

export const api = {
  getUsers: () => axios.get<User[]>(`${API_BASE}/users`),

  getGroups: () => axios.get<Group[]>(`${API_BASE}/groups`),

  createGroup: (name: string) =>
    axios.post<Group>(`${API_BASE}/groups`, { name }),

  getMessages: (groupId: string) =>
    axios.get<Message[]>(`${API_BASE}/groups/${groupId}/messages`),

  sendMessage: (groupId: string, userId: string, content: string) =>
    axios.post<Message>(`${API_BASE}/groups/${groupId}/messages`, {
      userId,
      content,
    }),

  deleteGroup: (groupId: string) =>
    axios.delete(`${API_BASE}/groups/${groupId}`),
};
