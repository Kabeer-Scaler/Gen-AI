import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { createMapMemoryService } from "../src/services/mapMemoryService.js";
import { ProviderError } from "../src/utils/errors.js";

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

function createContextAwareMockLLM(capturedInputs = []) {
  return {
    async generateText(messages) {
      capturedInputs.push(messages);
      const historyText = messages
        .filter((m) => m.role !== "system")
        .map((m) => `${m.role}: ${m.content}`)
        .join("\n");
      const lastUser = messages[messages.length - 1].content;

      if (/which language/i.test(lastUser)) {
        if (/JavaScript/i.test(historyText) && !/Python/i.test(historyText)) {
          return "You told me your preferred language is JavaScript.";
        }
        if (/Python/i.test(historyText) && !/JavaScript/i.test(historyText)) {
          return "You told me your preferred language is Python.";
        }
        return "You have not mentioned a preferred language in this conversation.";
      }

      if (/simplify the previous example/i.test(lastUser)) {
        const hadPrevAssistant = messages.some((m) => m.role === "assistant");
        assert.equal(hadPrevAssistant, true);
        return "Simplified closure example: const add = (x) => (y) => x + y;";
      }

      if (/closures/i.test(lastUser)) {
        return "A closure lets an inner function remember outer variables. Example: function outer() { let n = 0; return () => ++n; }";
      }

      return `Acknowledged: ${lastUser}`;
    },
  };
}

describe("Memory-Enabled Coding Tutor Acceptance Tests", () => {
  it("demonstrates stateless mode cannot recall prior turns", async () => {
    const captured = [];
    const app = createApp({ llmService: createContextAwareMockLLM(captured) });

    await withServer(app, async (baseUrl) => {
      await fetch(`${baseUrl}/api/tutor/stateless`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "My preferred language is JavaScript." }),
      });
      const res2 = await fetch(`${baseUrl}/api/tutor/stateless`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Which language do I prefer?" }),
      });
      assert.equal(res2.status, 200);
      const data2 = await res2.json();
      assert.match(data2.response, /have not mentioned/i);
      assert.equal(captured[1].length, 2); // system + current prompt only
    });
  });

  it("isolates Chat A (JavaScript) and Chat B (Python), supports follow-ups, clears A without affecting B, and loses RAM on restart", async () => {
    const captured = [];
    const memoryService = createMapMemoryService();
    const app = createApp({
      memoryService,
      llmService: createContextAwareMockLLM(captured),
    });

    await withServer(app, async (baseUrl) => {
      // Chat A sets JS
      const a1 = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "chat-A",
          prompt: "My preferred language is JavaScript.",
        }),
      });
      assert.equal(a1.status, 200);
      // Verify current prompt appears only once in model input
      assert.equal(captured[0].filter((m) => m.role === "user").length, 1);

      // Chat B sets Python
      const b1 = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "chat-B",
          prompt: "My preferred language is Python.",
        }),
      });
      assert.equal(b1.status, 200);

      // Chat A recalls JavaScript
      const a2 = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-A",
            prompt: "Which language do I prefer?",
          }),
        })
      ).json();
      assert.equal(a2.conversationId, "chat-A");
      assert.match(a2.response, /JavaScript/);

      // Chat B recalls Python (not A's JS)
      const b2 = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-B",
            prompt: "Which language do I prefer?",
          }),
        })
      ).json();
      assert.equal(b2.conversationId, "chat-B");
      assert.match(b2.response, /Python/);

      // Follow-up: explain closures then simplify previous example
      await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "chat-A",
          prompt: "Explain closures with a small example.",
        }),
      });
      const simplifyRes = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-A",
            prompt: "Simplify the previous example.",
          }),
        })
      ).json();
      assert.match(simplifyRes.response, /Simplified closure example/);

      // Clear Chat A -> 204
      const delRes = await fetch(`${baseUrl}/api/tutor/conversations/chat-A`, {
        method: "DELETE",
      });
      assert.equal(delRes.status, 204);

      // Chat A now has empty history
      const aAfterClear = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-A",
            prompt: "Which language do I prefer?",
          }),
        })
      ).json();
      assert.match(aAfterClear.response, /have not mentioned/i);

      // Chat B unaffected after clearing A
      const bAfterClearA = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-B",
            prompt: "Which language do I prefer?",
          }),
        })
      ).json();
      assert.match(bAfterClearA.response, /Python/);
    });

    // Simulate backend restart (fresh app + fresh Map): all histories disappear
    const restartedApp = createApp({ llmService: createContextAwareMockLLM([]) });
    await withServer(restartedApp, async (baseUrl) => {
      const bAfterRestart = await (
        await fetch(`${baseUrl}/api/tutor/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: "chat-B",
            prompt: "Which language do I prefer?",
          }),
        })
      ).json();
      assert.match(bAfterRestart.response, /have not mentioned/i);
    });
  });

  it("returns 400 for missing ID or empty prompt, and 502 on model failure leaving history unchanged", async () => {
    const memoryService = createMapMemoryService();
    let shouldFail = false;

    const app = createApp({
      memoryService,
      llmService: {
        async generateText() {
          if (shouldFail) throw new ProviderError("Gemini unavailable");
          return "Initial successful reply.";
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      const missingId = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Hello" }),
      });
      assert.equal(missingId.status, 400);

      const emptyPrompt = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "chat-1", prompt: "   " }),
      });
      assert.equal(emptyPrompt.status, 400);

      // First turn succeeds -> 2 messages stored
      const okRes = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "chat-1", prompt: "Explain map()" }),
      });
      assert.equal(okRes.status, 200);
      assert.equal(memoryService.getHistory("chat-1").length, 2);

      // Second turn fails -> 502 and history remains at 2 messages
      shouldFail = true;
      const failRes = await fetch(`${baseUrl}/api/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: "chat-1", prompt: "Give another example" }),
      });
      assert.equal(failRes.status, 502);
      assert.equal(memoryService.getHistory("chat-1").length, 2);
    });
  });
});
