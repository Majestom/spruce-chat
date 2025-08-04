import { create } from "zustand";
import type { User, Group, Message } from "./types";

interface ChatStore {
  users: User[];
  groups: Group[];
  messages: Message[];
  selectedGroupId: string | null;
  currentUserId: string;
  userGroupMemberships: Record<string, string[]>;
  isOffline: boolean;
  pendingActions: Array<{
    type: string;
    payload: unknown;
    timestamp: number;
  }>;

  setUsers: (users: User[]) => void;
  setGroups: (groups: Group[]) => void;
  setMessages: (messages: Message[] | ((prev: Message[]) => Message[])) => void;
  selectGroup: (groupId: string | null) => void;
  addMessage: (message: Message) => void;
  setCurrentUser: (userId: string) => void;
  setUserGroupMemberships: (memberships: Record<string, string[]> | ((prev: Record<string, string[]>) => Record<string, string[]>)) => void;
  setIsOffline: (offline: boolean) => void;
  addPendingAction: (action: { type: string; payload: unknown }) => void;
  clearPendingActions: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  users: [],
  groups: [],
  messages: [],
  selectedGroupId: null,
  currentUserId: "1",
  userGroupMemberships: {},
  isOffline: false,
  pendingActions: [],

  setUsers: (users) => set({ users }),
  setGroups: (groups) => set({ groups }),
  setMessages: (messages) => 
    set((state) => ({
      messages: typeof messages === 'function' ? messages(state.messages) : messages
    })),
  selectGroup: (groupId) => set({ selectedGroupId: groupId }),
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setCurrentUser: (userId) => set({ currentUserId: userId }),
  setUserGroupMemberships: (memberships) => 
    set((state) => ({
      userGroupMemberships: typeof memberships === 'function' ? memberships(state.userGroupMemberships) : memberships
    })),
  setIsOffline: (offline) => set({ isOffline: offline }),
  addPendingAction: (action) =>
    set((state) => ({
      pendingActions: [...state.pendingActions, { ...action, timestamp: Date.now() }]
    })),
  clearPendingActions: () => set({ pendingActions: [] }),
}));
