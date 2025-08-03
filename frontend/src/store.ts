import { create } from "zustand";
import type { User, Group, Message } from "../../types/index.js";

interface ChatStore {
  users: User[];
  groups: Group[];
  messages: Message[];
  selectedGroupId: string | null;
  currentUserId: string;

  setUsers: (users: User[]) => void;
  setGroups: (groups: Group[]) => void;
  setMessages: (messages: Message[]) => void;
  selectGroup: (groupId: string) => void;
  addMessage: (message: Message) => void;
  setCurrentUser: (userId: string) => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  users: [],
  groups: [],
  messages: [],
  selectedGroupId: null,
  currentUserId: "1",

  setUsers: (users) => set({ users }),
  setGroups: (groups) => set({ groups }),
  setMessages: (messages) => set({ messages }),
  selectGroup: (groupId) => set({ selectedGroupId: groupId }),
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setCurrentUser: (userId) => set({ currentUserId: userId }),
}));
