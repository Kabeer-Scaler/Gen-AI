/**
 * Bonus: Dependency-free unit tests for arrayMemoryService & mapMemoryService
 * using Node's built-in test runner.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createArrayMemoryService } from "../src/services/arrayMemoryService.js";
import { createMapMemoryService } from "../src/services/mapMemoryService.js";

describe("Stage 2 arrayMemoryService (demonstrates shared-history risk)", () => {
  it("mixes turns from different callers in one shared array", () => {
    const mem = createArrayMemoryService();
    mem.appendTurn("User A: JavaScript", "Reply A");
    mem.appendTurn("User B: Python", "Reply B");
    const history = mem.getHistory();
    assert.equal(history.length, 4);
    assert.equal(history[0].content, "User A: JavaScript");
    assert.equal(history[2].content, "User B: Python");
  });
});

describe("Stage 3 mapMemoryService (isolated per conversationId)", () => {
  it("returns empty array for unseen conversation IDs without mutating the Map", () => {
    const mem = createMapMemoryService();
    assert.deepEqual(mem.getHistory("unseen-chat"), []);
    assert.equal(mem.has("unseen-chat"), false);
    assert.equal(mem.conversationCount(), 0);
  });

  it("isolates histories across conversation IDs and returns defensive copies", () => {
    const mem = createMapMemoryService();
    mem.appendTurn("chat-A", "Prefer JS", "Using JS");
    mem.appendTurn("chat-B", "Prefer Python", "Using Python");

    const histA = mem.getHistory("chat-A");
    const histB = mem.getHistory("chat-B");
    assert.equal(histA.length, 2);
    assert.equal(histB.length, 2);
    assert.equal(histA[0].content, "Prefer JS");
    assert.equal(histB[0].content, "Prefer Python");

    // Mutating returned array does not corrupt internal Map state
    histA.push({ role: "user", content: "tampered" });
    assert.equal(mem.getHistory("chat-A").length, 2);
  });

  it("clears one conversation without affecting others", () => {
    const mem = createMapMemoryService();
    mem.appendTurn("chat-A", "Q1", "A1");
    mem.appendTurn("chat-B", "Q2", "A2");

    assert.equal(mem.clearConversation("chat-A"), true);
    assert.deepEqual(mem.getHistory("chat-A"), []);
    assert.equal(mem.getHistory("chat-B").length, 2);
  });
});
