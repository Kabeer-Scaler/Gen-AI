import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(() => crypto.randomUUID());
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");

  async function refreshConversations() {
    try {
      const list = await api.listConversations();
      setConversations(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(`Could not load conversation list: ${err.message}`);
    }
  }

  async function openConversation(id) {
    if (pending) return;
    setActiveId(id);
    setError("");
    setLoadingHistory(true);
    try {
      const data = await api.getMessages(id);
      setMessages(data.messages || []);
    } catch (err) {
      if (err.status === 404) {
        setMessages([]);
      } else {
        setError(err.message);
      }
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    refreshConversations();
  }, []);

  function handleNewChat() {
    if (pending) return;
    setActiveId(crypto.randomUUID());
    setMessages([]);
    setPrompt("");
    setError("");
  }

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || pending) return;

    const originatingId = activeId;
    setPending(true);
    setError("");
    setPrompt("");
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    try {
      const data = await api.sendChat({
        conversationId: originatingId,
        prompt: trimmed,
      });

      if (originatingId === activeId) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.response },
        ]);
      }
      await refreshConversations();
    } catch (err) {
      setError(`Failed to send (${err.status || "network"}): ${err.message}`);
      // Roll back optimistic user bubble on failure so UI matches DB state
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setPending(false);
    }
  }

  const activeMeta = conversations.find((c) => c.id === activeId);

  return (
    <div className="layout">
      <aside className="sidebar">
        <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Persistent Tutor Chats</h2>
        <button
          type="button"
          className="btn"
          onClick={handleNewChat}
          disabled={pending}
        >
          + New Chat
        </button>

        <div className="chat-list">
          {conversations.length === 0 ? (
            <p style={{ fontSize: "0.82rem", opacity: 0.75 }}>
              No saved conversations yet. Send a message to persist your first chat.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                className={`chat-item ${conv.id === activeId ? "active" : ""}`}
                onClick={() => openConversation(conv.id)}
                disabled={pending}
              >
                <div>{conv.title}</div>
                <span className="meta">
                  {new Date(conv.updatedAt).toLocaleString()}
                </span>
              </button>
            ))
          )}
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <strong>{activeMeta ? activeMeta.title : "New Conversation"}</strong>
            <div className="muted" style={{ fontFamily: "monospace" }}>
              conversationId: {activeId}
            </div>
          </div>
          <span className="muted">MongoDB-backed · Survives refresh &amp; restart</span>
        </div>

        {error && <div className="alert error">{error}</div>}

        <div className="messages">
          {loadingHistory ? (
            <p className="muted">Loading saved history…</p>
          ) : messages.length === 0 ? (
            <p className="muted">
              Start chatting or click any saved conversation in the sidebar to reopen it.
            </p>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} className={`msg ${m.role}`}>
                {m.content}
              </div>
            ))
          )}
          {pending && (
            <div className="msg assistant" style={{ opacity: 0.7 }}>
              Tutor is thinking…
            </div>
          )}
        </div>

        <form className="composer" onSubmit={handleSend}>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a follow-up or start a new coding topic..."
            disabled={pending}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
          />
          <button
            type="submit"
            className="btn"
            disabled={pending || !prompt.trim()}
          >
            {pending ? "Sending…" : "Send"}
          </button>
        </form>
      </main>
    </div>
  );
}
