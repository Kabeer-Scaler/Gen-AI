import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateCareerRequest } from "../src/utils/validation.js";
import {
  buildCareerUserPrompt,
  CAREER_SYSTEM_PROMPT,
} from "../src/utils/promptBuilder.js";
import {
  createCareerResearchService,
  extractFinalAgentText,
} from "../src/services/careerAgent.js";
import { createApp } from "../src/app.js";

describe("validateCareerRequest", () => {
  it("accepts valid payload with non-empty skills and defaults weeksAvailable to 4", () => {
    const result = validateCareerRequest({
      targetRole: " Backend Developer ",
      currentSkills: [" JavaScript ", "Node.js"],
      experienceLevel: " Fresher ",
      location: " India ",
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.data, {
      targetRole: "Backend Developer",
      currentSkills: ["JavaScript", "Node.js"],
      experienceLevel: "Fresher",
      location: "India",
      weeksAvailable: 4,
    });
  });

  it("allows empty currentSkills array for beginners", () => {
    const result = validateCareerRequest({
      targetRole: "AI Engineer",
      currentSkills: [],
      experienceLevel: "Fresher",
      location: "Remote",
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.data.currentSkills, []);
  });

  it("accepts valid weeksAvailable bonus and rejects invalid weeksAvailable", () => {
    const valid = validateCareerRequest({
      targetRole: "Frontend Developer",
      currentSkills: ["React"],
      experienceLevel: "Junior",
      location: "Germany",
      weeksAvailable: 6,
    });
    assert.equal(valid.valid, true);
    assert.equal(valid.data.weeksAvailable, 6);

    for (const bad of [0, -2, 2.5, "4", 100]) {
      const invalid = validateCareerRequest({
        targetRole: "Frontend Developer",
        currentSkills: ["React"],
        experienceLevel: "Junior",
        location: "Germany",
        weeksAvailable: bad,
      });
      assert.equal(invalid.valid, false);
    }
  });

  it("rejects missing targetRole or non-array currentSkills", () => {
    assert.equal(
      validateCareerRequest({
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "India",
      }).valid,
      false
    );

    assert.equal(
      validateCareerRequest({
        targetRole: "Backend Developer",
        currentSkills: "Node.js",
        experienceLevel: "Fresher",
        location: "India",
      }).valid,
      false
    );

    assert.equal(
      validateCareerRequest({
        targetRole: "Backend Developer",
        currentSkills: ["Node.js", "   "],
        experienceLevel: "Fresher",
        location: "India",
      }).valid,
      false
    );
  });
});

describe("promptBuilder", () => {
  it("builds user prompt with empty skills fallback and custom weeksAvailable", () => {
    const prompt = buildCareerUserPrompt({
      targetRole: "AI Engineer",
      currentSkills: [],
      experienceLevel: "Fresher",
      location: "India",
      weeksAvailable: 8,
    });

    assert.ok(prompt.includes("None (beginner starting from scratch)"));
    assert.ok(prompt.includes("8-week learning roadmap"));
    assert.ok(CAREER_SYSTEM_PROMPT.includes("Tavily search tool"));
  });
});

describe("extractFinalAgentText & createCareerResearchService", () => {
  it("extracts only the final AI message text, ignoring tool messages", () => {
    const result = {
      messages: [
        { role: "user", content: "Analyze Backend Developer" },
        { role: "ai", content: "" },
        { role: "tool", content: '{"results":[{"url":"https://example.com"}]}' },
        {
          role: "ai",
          content: "Final Career Report with https://example.com",
        },
      ],
    };

    assert.equal(
      extractFinalAgentText(result),
      "Final Career Report with https://example.com"
    );
  });

  it("throws when GEMINI_API_KEY or TAVILY_API_KEY is missing or placeholder", () => {
    assert.throws(
      () =>
        createCareerResearchService({
          geminiApiKey: "",
          tavilyApiKey: "valid-tavily",
        }),
      /GEMINI_API_KEY/
    );
    assert.throws(
      () =>
        createCareerResearchService({
          geminiApiKey: "valid-gemini",
          tavilyApiKey: "your_tavily_api_key_here",
        }),
      /TAVILY_API_KEY/
    );
  });

  it("invokes agent.invoke() and returns final text", async () => {
    const mockAgent = {
      async invoke() {
        return {
          messages: [
            { role: "user", content: "Prompt" },
            { role: "tool", content: "Search results" },
            { role: "assistant", content: "## Current Market Requirements\n..." },
          ],
        };
      },
    };

    const service = createCareerResearchService({ agent: mockAgent });
    const text = await service.analyzeCareer({
      targetRole: "Backend Developer",
      currentSkills: ["Node.js"],
      experienceLevel: "Fresher",
      location: "India",
      weeksAvailable: 4,
    });

    assert.match(text, /Current Market Requirements/);
  });
});

describe("POST /career/analyze HTTP endpoint", () => {
  async function withServer(careerService, fn) {
    const app = createApp(careerService);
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

  it("returns 200 and only { response } for valid request", async () => {
    const mockService = {
      async analyzeCareer() {
        return "Market requirements and 4-week roadmap.";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/career/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: "Backend Developer",
          currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"],
          experienceLevel: "Fresher",
          location: "India",
        }),
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.deepEqual(Object.keys(body), ["response"]);
    });
  });

  it("returns 400 and never invokes agent for missing targetRole", async () => {
    let agentCalled = false;
    const mockService = {
      async analyzeCareer() {
        agentCalled = true;
        return "unused";
      },
    };

    await withServer(mockService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/career/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentSkills: [],
          experienceLevel: "Fresher",
          location: "India",
        }),
      });
      assert.equal(res.status, 400);
    });

    assert.equal(agentCalled, false);
  });

  it("returns generic 502 when agent fails", async () => {
    const failingService = {
      async analyzeCareer() {
        throw new Error("Tavily or Gemini internal error");
      },
    };

    await withServer(failingService, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/career/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: "Backend Developer",
          currentSkills: [],
          experienceLevel: "Fresher",
          location: "India",
        }),
      });
      assert.equal(res.status, 502);
      const body = await res.json();
      assert.doesNotMatch(body.error, /Tavily or Gemini/);
    });
  });
});
