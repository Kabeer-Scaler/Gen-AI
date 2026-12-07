import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lookupUniversityInformation } from "../src/services/universityLookup.js";
import { getUniversityInformationTool } from "../src/tools/universityTool.js";
import { validateHelpdeskRequest } from "../src/utils/validation.js";
import {
  createHelpdeskService,
  extractFinalAgentText,
  HELPDESK_SYSTEM_PROMPT,
} from "../src/services/helpdeskAgent.js";
import { createApp } from "../src/app.js";

describe("lookupUniversityInformation", () => {
  it("matches existing topics with case and whitespace normalization", () => {
    const res = lookupUniversityInformation("  ATTENDANCE  ");
    assert.equal(res.found, true);
    assert.equal(res.topic, "attendance");
    assert.match(res.information, /75%/);
  });

  it("matches common aliases like exams and fee", () => {
    const exam = lookupUniversityInformation("exams");
    assert.equal(exam.found, true);
    assert.equal(exam.topic, "examination");

    const fee = lookupUniversityInformation("fee");
    assert.equal(fee.found, true);
    assert.equal(fee.topic, "fees");
  });

  it("returns not-found result for unknown topics", () => {
    const res = lookupUniversityInformation("hostel wifi");
    assert.equal(res.found, false);
    assert.match(res.message, /No university policy information found/);
  });
});

describe("getUniversityInformationTool (Zod + LangChain tool)", () => {
  it("invokes successfully with a valid topic", async () => {
    const raw = await getUniversityInformationTool.invoke({ topic: "library" });
    const parsed = JSON.parse(raw);
    assert.equal(parsed.found, true);
    assert.match(parsed.information, /8 AM to 10 PM/);
  });

  it("returns not-found JSON for an unknown topic", async () => {
    const raw = await getUniversityInformationTool.invoke({
      topic: "hostel_wifi",
    });
    const parsed = JSON.parse(raw);
    assert.equal(parsed.found, false);
  });

  it("fails Zod schema validation for invalid argument types", async () => {
    await assert.rejects(() =>
      getUniversityInformationTool.invoke({ topic: 12345 })
    );
    await assert.rejects(() =>
      getUniversityInformationTool.invoke({ topic: "" })
    );
  });
});

describe("validateHelpdeskRequest & createHelpdeskService", () => {
  it("validates non-empty prompt and rejects blank/non-string prompts", () => {
    assert.equal(
      validateHelpdeskRequest({ prompt: "  When are exams? " }).valid,
      true
    );
    assert.equal(validateHelpdeskRequest({ prompt: "   " }).valid, false);
    assert.equal(validateHelpdeskRequest({ prompt: 123 }).valid, false);
    assert.equal(validateHelpdeskRequest({}).valid, false);
  });

  it("does not paste policy details directly into system prompt", () => {
    assert.ok(!HELPDESK_SYSTEM_PROMPT.includes("December 15"));
    assert.ok(!HELPDESK_SYSTEM_PROMPT.includes("75%"));
    assert.ok(HELPDESK_SYSTEM_PROMPT.includes("get_university_information"));
  });

  it("extracts only the final AI text from agent messages", () => {
    const text = extractFinalAgentText({
      messages: [
        { role: "user", content: "Is 70% attendance enough?" },
        { role: "tool", content: '{"found":true,"information":"75%"}' },
        { role: "ai", content: "The university requires at least 75% attendance." },
      ],
    });
    assert.equal(text, "The university requires at least 75% attendance.");
  });

  it("throws when GEMINI_API_KEY is missing or placeholder", () => {
    assert.throws(
      () => createHelpdeskService({ apiKey: "" }),
      /GEMINI_API_KEY/
    );
  });
});

describe("POST /helpdesk/chat HTTP endpoint", () => {
  async function withServer(helpdeskService, fn) {
    const app = createApp(helpdeskService);
    const server = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      await fn(baseUrl);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  it("returns 200 and only { response } for valid prompt", async () => {
    const mockService = {
      async answerPrompt() {
        return "The library is open from 8 AM to 10 PM.";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/helpdesk/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Can I enter the library at 9 PM?" }),
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.deepEqual(Object.keys(body), ["response"]);
    });
  });

  it("returns 400 and never calls agent for empty prompt", async () => {
    let called = false;
    const mockService = {
      async answerPrompt() {
        called = true;
        return "unused";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/helpdesk/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "   " }),
      });
      assert.equal(res.status, 400);
    });
    assert.equal(called, false);
  });

  it("returns generic 502 on upstream failure", async () => {
    const failingService = {
      async answerPrompt() {
        throw new Error("Internal Gemini failure");
      },
    };

    await withServer(failingService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/helpdesk/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "When are exams?" }),
      });
      assert.equal(res.status, 502);
      const body = await res.json();
      assert.doesNotMatch(body.error, /Internal Gemini/);
    });
  });
});
