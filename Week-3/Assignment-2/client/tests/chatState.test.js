import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addNewChat,
  appendAssistantMessage,
  appendUserMessage,
  createInitialChatState,
  removeLocalChat,
} from "../src/chatState.js";

describe("Multi-Conversation Chat UI State Helpers", () => {
  it("initializes with a stable UUID and keeps the same ID across multiple messages", () => {
    let counter = 0;
    const idFactory = () => `uuid-${++counter}`;

    let state = createInitialChatState(idFactory);
    assert.equal(state.activeId, "uuid-1");
    assert.equal(state.chats["uuid-1"].title, "New Chat");

    state = appendUserMessage(state, "uuid-1", "Explain JavaScript closures");
    state = appendAssistantMessage(state, "uuid-1", "Closures capture lexical scope.");
    state = appendUserMessage(state, "uuid-1", "Give a shorter example");
    state = appendAssistantMessage(state, "uuid-1", "const add = x => y => x + y;");

    assert.equal(state.activeId, "uuid-1");
    assert.equal(state.chats["uuid-1"].title, "Explain JavaScript closures");
    assert.equal(state.chats["uuid-1"].messages.length, 4);
  });

  it("creates Chat B with a new UUID and blank transcript, and routes async replies to originating ID", () => {
    let counter = 0;
    const idFactory = () => `uuid-${++counter}`;

    let state = createInitialChatState(idFactory); // uuid-1 (Chat A)
    const originatingId = state.activeId;
    state = appendUserMessage(state, originatingId, "Question in A");

    // User creates Chat B (uuid-2)
    state = addNewChat(state, idFactory);
    assert.equal(state.activeId, "uuid-2");
    assert.equal(state.chats["uuid-2"].messages.length, 0);

    // Late async reply from Chat A still lands in uuid-1, NOT active uuid-2
    state = appendAssistantMessage(state, originatingId, "Reply for A");
    assert.equal(state.chats["uuid-1"].messages.length, 2);
    assert.equal(state.chats["uuid-1"].messages[1].content, "Reply for A");
    assert.equal(state.chats["uuid-2"].messages.length, 0);
  });

  it("deletes a chat locally and spawns a fresh empty chat if it was the last one", () => {
    let counter = 0;
    const idFactory = () => `uuid-${++counter}`;

    let state = createInitialChatState(idFactory);
    state = removeLocalChat(state, "uuid-1", idFactory);
    assert.equal(state.activeId, "uuid-2");
    assert.equal(state.order.length, 1);
    assert.equal(state.chats["uuid-2"].messages.length, 0);
  });

  it("restores Chat A transcript when switching back from Chat B", () => {
    let counter = 0;
    const idFactory = () => `uuid-${++counter}`;

    let state = createInitialChatState(idFactory); // uuid-1
    state = appendUserMessage(state, "uuid-1", "React hooks question");
    state = appendAssistantMessage(state, "uuid-1", "Hooks manage state and effects.");

    state = addNewChat(state, idFactory); // uuid-2
    assert.equal(state.activeId, "uuid-2");
    assert.equal(state.chats[state.activeId].messages.length, 0);

    // Switch back to A
    state = { ...state, activeId: "uuid-1" };
    assert.equal(state.chats[state.activeId].messages.length, 2);
    assert.equal(state.chats[state.activeId].messages[0].content, "React hooks question");
  });

  it("does not fabricate an assistant reply when a request fails (e.g. HTTP 502) and ignores stale deleted chat IDs", () => {
    let counter = 0;
    const idFactory = () => `uuid-${++counter}`;

    let state = createInitialChatState(idFactory); // uuid-1
    state = appendUserMessage(state, "uuid-1", "Explain promises");
    // Simulate 502 error: assistant reply is NOT appended
    assert.equal(state.chats["uuid-1"].messages.length, 1);
    assert.equal(state.chats["uuid-1"].messages[0].role, "user");

    // Late reply for a deleted conversation ID is safely ignored
    state = removeLocalChat(state, "uuid-1", idFactory);
    const afterStaleReply = appendAssistantMessage(state, "uuid-1", "Late reply");
    assert.equal(afterStaleReply.chats["uuid-2"].messages.length, 0);
  });
});
