import { useEffect, useState, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import { useChatStore } from "./store";
import { api } from "./api";
import "./App.css";

function App() {
  const {
    groups,
    users,
    messages,
    selectedGroupId,
    currentUserId,
    userGroupMemberships,
    isOffline,
    setGroups,
    setUsers,
    setMessages,
    selectGroup,
    setCurrentUser,
    setUserGroupMemberships,
    setIsOffline,
    addPendingAction,
    pendingActions,
    lastSyncTimestamp,
    isSyncing,
    setLastSyncTimestamp,
    setIsSyncing,
    processSyncResponse,
  } = useChatStore();

  const [newGroupName, setNewGroupName] = useState("");
  const [showAvailableGroups, setShowAvailableGroups] = useState(false);

  const loadData = useCallback(async () => {
    if (isOffline) return;
    
    try {
      const [usersRes, groupsRes] = await Promise.all([
        api.getUsers(),
        api.getGroups(),
      ]);
      setUsers(usersRes.data);
      setGroups(groupsRes.data);
      
      const memberships: Record<string, string[]> = {};
      for (const group of groupsRes.data) {
        try {
          const membersRes = await api.getGroupMembers(group.id);
          memberships[group.id] = membersRes.data.map((m: { id: string }) => m.id);
        } catch (error) {
          console.error(`Failed to load members for group ${group.id}:`, error);
          memberships[group.id] = [];
        }
      }
      setUserGroupMemberships(memberships);
    } catch (error) {
      console.error("Failed to load data:", error);
    }
  }, [setUsers, setGroups, setUserGroupMemberships, isOffline]);

  const loadMessages = useCallback(
    async (groupId: string) => {
      try {
        const res = await api.getMessages(groupId);
        setMessages(res.data);
      } catch (error) {
        console.error("Failed to load messages:", error);
      }
    },
    [setMessages]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (selectedGroupId) {
      loadMessages(selectedGroupId);
    }
  }, [selectedGroupId, loadMessages]);

  useEffect(() => {
    if (selectedGroupId && userGroupMemberships[selectedGroupId] && !userGroupMemberships[selectedGroupId].includes(currentUserId)) {
      selectGroup(null);
      setMessages([]);
    }
  }, [currentUserId, selectedGroupId, userGroupMemberships, selectGroup, setMessages]);

  const performSync = useCallback(async () => {
    if (isSyncing || pendingActions.length === 0) return;

    setIsSyncing(true);

    try {
      // Upload Phase: Send pending actions to server
      if (pendingActions.length > 0) {
        const uploadResponse = await api.syncUpload(currentUserId, pendingActions);
        
        if (uploadResponse.data.processedActions) {
          processSyncResponse(uploadResponse.data.processedActions);
          
          // Update sync status for processed messages
          uploadResponse.data.processedActions.forEach((processedAction: any) => {
            if (processedAction.type === 'SEND_MESSAGE') {
              setMessages(prevMessages => 
                prevMessages.map(msg => 
                  msg.id === processedAction.result.messageId 
                    ? { ...msg, syncStatus: 'synced' as const, serverTimestamp: processedAction.result.serverTimestamp }
                    : msg
                )
              );
            }
          });
        }

        // Handle failed actions
        if (uploadResponse.data.failedActions && uploadResponse.data.failedActions.length > 0) {
          uploadResponse.data.failedActions.forEach((failedAction: any) => {
            console.error(`Failed to sync action ${failedAction.id}:`, failedAction.error);
            
            // Mark failed messages in UI
            setMessages(prevMessages => 
              prevMessages.map(msg => 
                pendingActions.some(action => 
                  action.type === 'SEND_MESSAGE' && 
                  action.payload.messageId === msg.id && 
                  action.id === failedAction.id
                ) ? { ...msg, syncStatus: 'failed' as const } : msg
              )
            );
          });
        }

        setLastSyncTimestamp(uploadResponse.data.serverTimestamp);
      }

      // Download Phase: Get changes from server
      const memberGroupIds = Object.keys(userGroupMemberships).filter(groupId => 
        userGroupMemberships[groupId]?.includes(currentUserId)
      );

      if (memberGroupIds.length > 0) {
        const downloadResponse = await api.syncDownload(
          currentUserId, 
          lastSyncTimestamp || undefined, 
          memberGroupIds
        );

        // Merge new messages from server
        if (downloadResponse.data.messages && downloadResponse.data.messages.length > 0) {
          setMessages(prevMessages => {
            const existingIds = new Set(prevMessages.map(msg => msg.id));
            const newMessages = downloadResponse.data.messages.filter(
              (msg: any) => !existingIds.has(msg.id)
            );
            
            return [...prevMessages, ...newMessages].sort((a, b) => 
              new Date(a.serverTimestamp || a.createdAt).getTime() - 
              new Date(b.serverTimestamp || b.createdAt).getTime()
            );
          });
        }

        // Handle group membership changes
        if (downloadResponse.data.groupChanges && downloadResponse.data.groupChanges.length > 0) {
          downloadResponse.data.groupChanges.forEach((change: any) => {
            if (change.type === 'USER_JOINED_GROUP') {
              setUserGroupMemberships(prev => ({
                ...prev,
                [change.groupId]: [...(prev[change.groupId] || []), change.userId]
              }));
            }
          });
        }

        setLastSyncTimestamp(downloadResponse.data.serverTimestamp);
      }
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, pendingActions, currentUserId, userGroupMemberships, lastSyncTimestamp, setIsSyncing, processSyncResponse, setMessages, setUserGroupMemberships, setLastSyncTimestamp]);

  // Auto-sync when coming back online
  useEffect(() => {
    if (!isOffline && pendingActions.length > 0) {
      performSync();
    }
  }, [isOffline, performSync, pendingActions.length]);

  const createGroup = async () => {
    if (!newGroupName.trim()) return;

    try {
      await api.createGroup(newGroupName, currentUserId);
      setNewGroupName("");
      loadData();
    } catch (error) {
      console.error("Failed to create group:", error);
    }
  };

  const sendMessage = async (content: string) => {
    if (!selectedGroupId || !content.trim()) return;

    const messageId = uuidv4();
    const clientTimestamp = new Date().toISOString();
    
    const optimisticMessage = {
      id: messageId,
      groupId: selectedGroupId,
      userId: currentUserId,
      content: content.trim(),
      createdAt: clientTimestamp,
      clientTimestamp,
      syncStatus: 'pending' as const
    };

    setMessages(prevMessages => [...prevMessages, optimisticMessage]);

    if (isOffline) {
      addPendingAction({
        type: 'SEND_MESSAGE',
        payload: {
          messageId,
          groupId: selectedGroupId,
          userId: currentUserId,
          content: content.trim(),
          clientTimestamp
        }
      });
      return;
    }

    try {
      await api.sendMessage(selectedGroupId, currentUserId, content, messageId, clientTimestamp);
      
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { ...msg, syncStatus: 'synced' as const }
            : msg
        )
      );
    } catch (error) {
      console.error("Failed to send message:", error);
      
      setMessages(prevMessages => 
        prevMessages.map(msg => 
          msg.id === messageId 
            ? { ...msg, syncStatus: 'failed' as const }
            : msg
        )
      );
    }
  };

  const removeGroup = async (groupId: string) => {
    if (
      !window.confirm(
        "Are you sure you want to remove this group? All messages will be deleted."
      )
    )
      return;

    try {
      await api.deleteGroup(groupId);

      if (selectedGroupId === groupId) {
        selectGroup(null);
        setMessages([]);
      }

      loadData();
    } catch (error) {
      console.error("Failed to remove group:", error);
      alert("Failed to remove group. Please try again.");
    }
  };

  const joinGroup = async (groupId: string) => {
    try {
      if (isOffline) {
        addPendingAction({
          type: 'JOIN_GROUP',
          payload: { groupId, userId: currentUserId }
        });
        
        setUserGroupMemberships((prev) => ({
          ...prev,
          [groupId]: [...(prev[groupId] || []), currentUserId]
        }));
        
        alert("Group join queued for when you're back online");
        return;
      }

      await api.joinGroup(groupId, currentUserId);
      
      setUserGroupMemberships((prev) => ({
        ...prev,
        [groupId]: [...(prev[groupId] || []), currentUserId]
      }));
      
      alert("Successfully joined group!");
    } catch (error) {
      console.error("Failed to join group:", error);
      alert("Failed to join group. Please try again.");
    }
  };

  const currentUser = users.find((u) => u.id === currentUserId);
  
  const myGroups = groups.filter(group => 
    userGroupMemberships[group.id]?.includes(currentUserId)
  );
  
  const availableGroups = groups.filter(group => 
    !userGroupMemberships[group.id]?.includes(currentUserId)
  );

  return (
    <div className="app">
      <div className="header">
        <div className="user-switcher">
          <h3>Current User: {currentUser?.name}</h3>
          <select
            value={currentUserId}
            onChange={(e) => setCurrentUser(e.target.value)}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
          <button 
            onClick={() => setIsOffline(!isOffline)}
            style={{ 
              marginLeft: '10px', 
              backgroundColor: isOffline ? '#ff6b6b' : '#51cf66',
              color: 'white',
              border: 'none',
              padding: '5px 10px',
              borderRadius: '4px'
            }}
          >
            {isOffline ? 'Offline' : 'Online'}
          </button>
          {pendingActions.length > 0 && (
            <button 
              onClick={performSync}
              disabled={isSyncing}
              style={{ 
                marginLeft: '10px', 
                backgroundColor: isSyncing ? '#64748b' : '#0891b2',
                color: 'white',
                border: 'none',
                padding: '5px 10px',
                borderRadius: '4px',
                cursor: isSyncing ? 'not-allowed' : 'pointer'
              }}
            >
              {isSyncing ? 'Syncing...' : `Sync (${pendingActions.length})`}
            </button>
          )}
        </div>
        <div className="create-group">
          <h3>Create Group</h3>
          <input
            type="text"
            placeholder="Group name"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createGroup()}
          />
          <button onClick={createGroup}>Create</button>
        </div>
      </div>
      <div className="main-content">
        <div className="sidebar">
          <div className="groups-list">
            <h3>My Groups</h3>
            {myGroups.map((group) => (
              <div key={group.id} className="group-item">
                <button
                  key={group.id}
                  className={`group ${
                    selectedGroupId === group.id ? "active" : ""
                  }`}
                  onClick={() => selectGroup(group.id)}
                >
                  {group.name}
                </button>
                <button
                  className="remove-group-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeGroup(group.id);
                  }}
                  title="Remove group"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          
          {availableGroups.length > 0 && (
            <div className="available-groups-list">
              <h3>Available Groups</h3>
              <button 
                onClick={() => setShowAvailableGroups(!showAvailableGroups)}
                style={{ marginBottom: '10px' }}
              >
                {showAvailableGroups ? 'Hide' : 'Show'} Available Groups
              </button>
              {showAvailableGroups && availableGroups.map((group) => (
                <div key={group.id} className="group-item">
                  <span className="group-name">{group.name}</span>
                  <button
                    className="join-group-btn"
                    onClick={() => joinGroup(group.id)}
                    title="Join group"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="chat">
          {selectedGroupId ? (
            <>
              <div className="messages">
                {messages.map((message) => {
                  const user = users.find((u) => u.id === message.userId);
                  const isCurrentUser = message.userId === currentUserId;
                  return (
                    <div
                      key={message.id}
                      className={`message ${
                        isCurrentUser
                          ? "message-current-user"
                          : "message-other-user"
                      }`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <strong>{user?.name}: </strong>
                          {message.content}
                        </div>
                        {message.syncStatus && (
                          <span 
                            style={{ 
                              fontSize: '12px', 
                              opacity: 0.7,
                              marginLeft: '8px'
                            }}
                          >
                            {message.syncStatus === 'pending' && '⏳'}
                            {message.syncStatus === 'synced' && '✓'}
                            {message.syncStatus === 'failed' && '❌'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <MessageInput onSend={sendMessage} />
            </>
          ) : (
            <div className="no-group">Select a group to start chatting</div>
          )}
        </div>
      </div>
    </div>
  );
}

function MessageInput({ onSend }: { onSend: (content: string) => void }) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem("message") as HTMLInputElement;
    onSend(input.value);
    input.value = "";
  };

  return (
    <form onSubmit={handleSubmit} className="message-input">
      <input
        name="message"
        type="text"
        placeholder="Type a message..."
        autoComplete="off"
      />
      <button type="submit">Send</button>
    </form>
  );
}

export default App;
