import React, { useState } from "react";
import { clearServerConversation, sendTutorMessage } from "./api.js";
import {
  addNewChat,
  appendAssistantMessage,
  appendUserMessage,
  createInitialChatState,
  removeLocalChat,
} from "./chatState.js";

export default function App() {
  // Lazy initializer ensures crypto.randomUUID() runs once on mount, never per request
  const [chatState, setChatState] = useState(() => createInitialChatState());
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const activeChat = chatState.chats[chatState.activeId];

  function handleNewChat() {
    if (pending) return;
    setError("");
    setPrompt("");
    setChatState((prev) => addNewChat(prev));
  }

  function handleSelectChat(id) {
    if (pending) return;
    setError("");
    setChatState((prev) => ({ ...prev, activeId: id }));
  }

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || pending || !activeChat) return;

    // Capture the originating conversation ID before awaiting the network call
    const originatingId = activeChat.id;

    setPending(true);
    setError("");
    setPrompt("");
    setChatState((prev) => appendUserMessage(prev, originatingId, trimmed));

    try {
      const data = await sendTutorMessage({
        conversationId: originatingId,
        prompt: trimmed,
      });

      if (!data?.response || !String(data.response).trim()) {
        throw new Error("Server returned an empty assistant response.");
      }

      // Append reply strictly to the originating conversation
      setChatState((prev) =>
        appendAssistantMessage(prev, originatingId, data.response)
      );
    } catch (err) {
      setError(
        `Request failed (${err.status || "network"}): ${err.message}. No assistant reply was added.`
      );
    } finally {
      setPending(false);
    }
  }

  // Bonus: local-only delete (does not clear server Map)
  function handleDeleteLocalOnly() {
    if (pending || !activeChat) return;
    setError("");
    setChatState((prev) => removeLocalChat(prev, activeChat.id));
  }

  // Bonus: clear server Map history AND remove local chat
  async function handleClearServerAndLocal() {
    if (pending || !activeChat) return;
    const targetId = activeChat.id;
    setPending(true);
    setError("");
    try {
      await clearServerConversation(targetId);
      setChatState((prev) => removeLocalChat(prev, targetId));
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h2>Coding Tutor Chats</h2>
        <button
          type="button"
          className="btn"
          onClick={handleNewChat}
          disabled={pending}
        >
          + New Chat
        </button>

        <div className="alert note">
          In-memory session only: refreshing the browser clears this local chat list.
        </div>

        <div className="chat-list">
          {chatState.order.map((id) => {
            const chat = chatState.chats[id];
            const isActive = id === chatState.activeId;
            return (
              <button
                key={id}
                type="button"
                className={`chat-item ${isActive ? "active" : ""}`}
                onClick={() => handleSelectChat(id)}
                disabled={pending}
              >
                <div>{chat.title}</div>
                <span className="id-tag">
                  {id.slice(0, 8)}… · {chat.messages.length} msg(s)
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <strong>{activeChat?.title || "Chat"}</strong>
            <div className="muted" style={{ fontFamily: "monospace" }}>
              conversationId: {activeChat?.id}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn secondary"
              onClick={handleDeleteLocalOnly}
              disabled={pending}
              title="Removes only from browser React state"
            >
              Delete Local Only
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={handleClearServerAndLocal}
              disabled={pending}
              title="Calls DELETE /api/tutor/conversations/:id and removes locally"
            >
              Clear Server + Local
            </button>
          </div>
        </div>

        {error && <div className="alert error">{error}</div>}

        <div className="messages">
          {!activeChat || activeChat.messages.length === 0 ? (
            <p className="muted">
              Start a conversation! Each chat uses a stable UUID so topics stay isolated.
            </p>
          ) : (
            activeChat.messages.map((msg, idx) => (
              <div key={idx} className={`msg ${msg.role}`}>
                {msg.content}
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
            placeholder="Ask a coding question (e.g., Explain closures in JavaScript)..."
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
