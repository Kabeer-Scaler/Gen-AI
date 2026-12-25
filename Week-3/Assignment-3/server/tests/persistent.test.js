import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Conversation, MAX_TITLE_LENGTH } from "../src/models/Conversation.js";
import { Message } from "../src/models/Message.js";
import { ProviderError } from "../src/utils/errors.js";

/**
 * Persistent-store simulator mimicking Mongoose's query chain (.sort().select().lean())
 * so we can test server restart survival, tie-breaking, $setOnInsert title preservation,
 * and DB failures deterministically.
 */
function createInMemoryMongoStore() {
  const conversations = new Map();
  const messages = [];
  let tick = 1_700_000_000_000;

  function makeQuery(rows) {
    let result = [...rows];
    return {
      sort(spec) {
        if (spec.updatedAt === -1) {
          result.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        } else if (spec.createdAt === 1) {
          result.sort((a, b) => {
            const diff = a.createdAt.getTime() - b.createdAt.getTime();
            if (diff !== 0) return diff;
            return String(a._id).localeCompare(String(b._id));
          });
        }
        return this;
      },
      select() {
        return this;
      },
      async lean() {
        return result.map((r) => ({ ...r }));
      },
    };
  }

  const ConversationModel = {
    async findOneAndUpdate(filter, update) {
      const id = filter._id;
      const existing = conversations.get(id);
      tick += 1000;
      const now = new Date(tick);
      if (!existing) {
        const doc = {
          _id: id,
          title: update.$setOnInsert.title,
          createdAt: now,
          updatedAt: update.$set?.updatedAt || now,
        };
        conversations.set(id, doc);
        return doc;
      }
      const updated = {
        ...existing,
        updatedAt: update.$set?.updatedAt || now,
      };
      conversations.set(id, updated);
      return updated;
    },
    find() {
      return makeQuery(Array.from(conversations.values()));
    },
    findById(id) {
      const doc = conversations.get(id) ?? null;
      return {
        select() {
          return this;
        },
        async lean() {
          return doc ? { ...doc } : null;
        },
      };
    },
    _store: conversations,
  };

  const MessageModel = {
    find(filter = {}) {
      const matched = filter.conversationId
        ? messages.filter((m) => m.conversationId === filter.conversationId)
        : [...messages];
      return makeQuery(matched);
    },
    async insertMany(docs) {
      // Intentionally give both messages in a turn the SAME timestamp
      // to verify deterministic _id tie-breaker ordering!
      tick += 1000;
      const sameTimestamp = new Date(tick);
      const inserted = docs.map((d) => ({
        _id: new mongoose.Types.ObjectId(),
        ...d,
        createdAt: sameTimestamp,
        updatedAt: sameTimestamp,
      }));
      messages.push(...inserted);
      return inserted;
    },
    _store: messages,
  };

  return { ConversationModel, MessageModel };
}

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe("Schema & compound index verification", () => {
  it("defines a compound index on Message(conversationId, createdAt, _id) and string _id on Conversation", () => {
    const indexes = Message.schema.indexes();
    const hasCompound = indexes.some(
      ([fields]) =>
        fields.conversationId === 1 &&
        fields.createdAt === 1 &&
        fields._id === 1
    );
    assert.equal(hasCompound, true);
    assert.equal(Conversation.schema.path("_id").instance, "String");
  });
});

describe("Persistent AI Conversation History API Acceptance Tests", () => {
  let db;

  beforeEach(() => {
    db = createInMemoryMongoStore();
  });

  function createMockLLM(captured = []) {
    return {
      async generateText(messages) {
        captured.push(messages);
        const combined = messages
          .filter((m) => m.role !== "system")
          .map((m) => m.content)
          .join(" ");
        const lastPrompt = messages[messages.length - 1].content;
        if (/which language/i.test(lastPrompt)) {
          if (/TypeScript/i.test(combined)) {
            return "You said your preferred language is TypeScript.";
          }
          return "No language was mentioned in this conversation.";
        }
        return `Tutor reply to: ${lastPrompt.slice(0, 40)}`;
      },
    };
  }

  it("persists first & second turns, preserves original title truncated to 100 chars, survives server restart, isolates different IDs, and serves history GET routes", async () => {
    const captured = [];
    const app1 = createApp({ ...db, llmService: createMockLLM(captured) });

    const longFirstPrompt =
      "My preferred language is TypeScript. " + "A".repeat(120);

    await withServer(app1, async (baseUrl) => {
      // Fresh ID, first turn -> 1 conversation + 2 messages
      const r1 = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          prompt: longFirstPrompt,
        }),
      });
      assert.equal(r1.status, 200);
      assert.equal(db.ConversationModel._store.size, 1);
      assert.equal(db.MessageModel._store.length, 2);
      assert.equal(
        db.ConversationModel._store.get("conv-1").title.length,
        MAX_TITLE_LENGTH
      );

      // Second turn with same ID -> same conversation metadata, 4 message docs
      const r2 = await fetch(`${baseUrl}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          prompt: "Explain generics briefly.",
        }),
      });
      assert.equal(r2.status, 200);
      assert.equal(db.ConversationModel._store.size, 1);
      assert.equal(db.MessageModel._store.length, 4);
      // Original title preserved!
      assert.match(
        db.ConversationModel._store.get("conv-1").title,
        /^My preferred language is TypeScript/
      );
    });

    // Simulate backend restart: brand-new Express app pointed at the SAME persistent DB
    const appAfterRestart = createApp({
      ...db,
      llmService: createMockLLM(captured),
    });

    await withServer(appAfterRestart, async (baseUrl) => {
      // Reuse conv-1 after restart -> recalls TypeScript from DB
      const followUp = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "conv-1",
            prompt: "Which language did I mention?",
          }),
        })
      ).json();
      assert.match(followUp.response, /TypeScript/);

      // Different ID (conv-2) -> isolated, no messages from conv-1
      const other = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "conv-2",
            prompt: "Which language did I mention?",
          }),
        })
      ).json();
      assert.match(other.response, /No language was mentioned/);

      // GET /api/conversations -> sorted latest activity first (conv-2 then conv-1)
      const listRes = await fetch(`${baseUrl}/api/conversations`);
      assert.equal(listRes.status, 200);
      const list = await listRes.json();
      assert.equal(list.length, 2);
      assert.equal(list[0].id, "conv-2");
      assert.equal(list[1].id, "conv-1");

      // GET /api/conversations/conv-1/messages -> 6 messages in chronological order
      const msgRes = await fetch(`${baseUrl}/api/conversations/conv-1/messages`);
      assert.equal(msgRes.status, 200);
      const msgBody = await msgRes.json();
      assert.equal(msgBody.conversationId, "conv-1");
      assert.equal(msgBody.messages.length, 6);
      assert.equal(msgBody.messages[0].role, "user");
      assert.equal(msgBody.messages[1].role, "assistant");

      // Unknown conversation -> 404
      const missingRes = await fetch(
        `${baseUrl}/api/conversations/does-not-exist/messages`
      );
      assert.equal(missingRes.status, 404);
    });
  });

  it("returns 502 on provider failure with no writes", async () => {
    const failingProviderApp = createApp({
      ...db,
      llmService: {
        async generateText() {
          throw new ProviderError("Gemini timeout");
        },
      },
    });

    await withServer(failingProviderApp, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "conv-fail", prompt: "Hello" }),
      });
      assert.equal(res.status, 502);
      assert.equal(db.ConversationModel._store.size, 0);
      assert.equal(db.MessageModel._store.length, 0);
    });
  });

  it("returns 500 when database is unavailable with no false success", async () => {
    const failingDbApp = createApp({
      ConversationModel: db.ConversationModel,
      MessageModel: {
        find() {
          return {
            sort() { return this; },
            select() { return this; },
            async lean() { throw new Error("MongoDB unavailable"); },
          };
        },
      },
      llmService: { async generateText() { return "Should not succeed"; } },
    });

    await withServer(failingDbApp, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "conv-db-down", prompt: "Hello" }),
      });
      assert.equal(res.status, 500);
    });
  });

  it("rejects invalid conversationId (>100 chars or disallowed characters) and empty prompt with 400", async () => {
    const app = createApp({
      ...db,
      llmService: { async generateText() { return "ok"; } },
    });

    await withServer(app, async (baseUrl) => {
      const tooLongId = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "a".repeat(101), prompt: "Hi" }),
      });
      assert.equal(tooLongId.status, 400);

      const badCharsId = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "bad id!", prompt: "Hi" }),
      });
      assert.equal(badCharsId.status, 400);

      const emptyPrompt = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "valid-id_1", prompt: "   " }),
      });
      assert.equal(emptyPrompt.status, 400);
    });
  });
});
