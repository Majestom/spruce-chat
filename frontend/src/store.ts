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
    id: string;
    type: string;
    payload: unknown;
    timestamp: number;
    clientTimestamp: string;
  }>;
  lastSyncTimestamp: string | null;
  isSyncing: boolean;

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
  setLastSyncTimestamp: (timestamp: string | null) => void;
  setIsSyncing: (syncing: boolean) => void;
  processSyncResponse: (processedActions: Array<{id: string}>) => void;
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
  lastSyncTimestamp: null,
  isSyncing: false,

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
      pendingActions: [...state.pendingActions, { 
        ...action, 
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        clientTimestamp: new Date().toISOString()
      }]
    })),
  clearPendingActions: () => set({ pendingActions: [] }),
  setLastSyncTimestamp: (timestamp) => set({ lastSyncTimestamp: timestamp }),
  setIsSyncing: (syncing) => set({ isSyncing: syncing }),
  processSyncResponse: (processedActions) =>
    set((state) => ({
      pendingActions: state.pendingActions.filter(
        action => !processedActions.some(processed => processed.id === action.id)
      )
    })),
}));
