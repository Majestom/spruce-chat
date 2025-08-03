import { useCallback, useEffect } from "react";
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
  } = useChatStore();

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

  const sendMessage = async (content: string) => {
    if (!selectedGroupId || !content.trim()) return;

    try {
      await api.sendMessage(selectedGroupId, currentUserId, content);
      loadMessages(selectedGroupId); // Reload messages
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  return (
    <div className="app">
      <div className="sidebar">
        <h2>Groups</h2>
        {groups.map((group) => (
          <div
            key={group.id}
            className={`group ${selectedGroupId === group.id ? "active" : ""}`}
            onClick={() => selectGroup(group.id)}
          >
            {group.name}
          </div>
        ))}
      </div>

      <div className="chat">
        {selectedGroupId ? (
          <>
            <div className="messages">
              {messages.map((message) => {
                const user = users.find((u) => u.id === message.userId);
                return (
                  <div key={message.id} className="message">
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
