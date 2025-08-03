import { useEffect, useState, useCallback } from "react";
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
    setGroups,
    setUsers,
    setMessages,
    selectGroup,
    setCurrentUser,
  } = useChatStore();

  const [newGroupName, setNewGroupName] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [usersRes, groupsRes] = await Promise.all([
        api.getUsers(),
        api.getGroups(),
      ]);
      setUsers(usersRes.data);
      setGroups(groupsRes.data);
    } catch (error) {
      console.error("Failed to load data:", error);
    }
  }, [setUsers, setGroups]);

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

  const createGroup = async () => {
    if (!newGroupName.trim()) return;

    try {
      await api.createGroup(newGroupName);
      setNewGroupName("");
      loadData();
    } catch (error) {
      console.error("Failed to create group:", error);
    }
  };

  const sendMessage = async (content: string) => {
    if (!selectedGroupId || !content.trim()) return;

    try {
      await api.sendMessage(selectedGroupId, currentUserId, content);
      loadMessages(selectedGroupId);
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  const currentUser = users.find((u) => u.id === currentUserId);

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
        </div>
        <div className="create-group">
          <h3>Create Group</h3>
          <input
            type="text"
            placeholder="Group name"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && createGroup()}
          />
          <button onClick={createGroup}>Create</button>
        </div>
      </div>
      <div className="main-content">
        <div className="sidebar">
          <div className="groups-list">
            <h3>Groups</h3>
            {groups.map((group) => (
              <button
                key={group.id}
                className={`group ${
                  selectedGroupId === group.id ? "active" : ""
                }`}
                onClick={() => selectGroup(group.id)}
              >
                {group.name}
              </button>
            ))}
          </div>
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
                      <strong>{user?.name}: </strong>
                      {message.content}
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
