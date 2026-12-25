import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import {
  calculateStudySchedule,
  MS_PER_UTC_DAY,
} from "../src/utils/planValidation.js";
import { buildStudyPlanMessages } from "../src/prompts/goalPrompt.js";
import { ProviderError } from "../src/utils/errors.js";
import { MAX_PLAN_LENGTH } from "../src/models/StudyPlan.js";

function createInMemoryRepositories() {
  const goals = new Map();
  const plans = [];

  const StudyGoalModel = {
    async find() {
      return {
        sort() {
          return Array.from(goals.values());
        },
      };
    },
    async findById(id) {
      return goals.get(String(id)) ?? null;
    },
    async create(data) {
      const _id = new mongoose.Types.ObjectId();
      const now = new Date("2026-05-01T08:00:00.000Z");
      const doc = { _id, ...data, createdAt: now, updatedAt: now };
      goals.set(String(_id), doc);
      return doc;
    },
    async findByIdAndUpdate(id, updates) {
      const existing = goals.get(String(id));
      if (!existing) return null;
      const updated = {
        ...existing,
        ...updates,
        updatedAt: new Date(existing.updatedAt.getTime() + 60_000),
      };
      goals.set(String(id), updated);
      return updated;
    },
    _store: goals,
  };

  const StudyPlanModel = {
    async find(filter = {}) {
      const matched = filter.goalId
        ? plans.filter((p) => String(p.goalId) === String(filter.goalId))
        : [...plans];
      return {
        sort() {
          return matched;
        },
      };
    },
    async findOne(query) {
      if (query?.idempotencyKey) {
        return plans.find((p) => p.idempotencyKey === query.idempotencyKey) ?? null;
      }
      return null;
    },
    async create(doc) {
      const saved = {
        _id: new mongoose.Types.ObjectId(),
        ...doc,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      plans.push(saved);
      return saved;
    },
    _store: plans,
  };

  return { StudyGoalModel, StudyPlanModel };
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

describe("Deterministic UTC calendar-day and budget calculations", () => {
  const fixedNow = new Date("2026-05-01T14:30:00.000Z");

  it("computes 5 inclusive days and 7.5 hours for a deadline 4 calendar days after today at 1.5h/day", () => {
    const deadline = new Date("2026-05-05T00:00:00.000Z");
    const result = calculateStudySchedule(deadline, 1.5, fixedNow);
    assert.equal(result.days, 5);
    assert.equal(result.availableHours, 7.5);
    assert.equal(result.deadlineIsoDate, "2026-05-05");
  });

  it("computes a 1-day plan when deadline is today (UTC)", () => {
    const deadline = new Date("2026-05-01T23:59:59.000Z");
    const result = calculateStudySchedule(deadline, 2, fixedNow);
    assert.equal(result.days, 1);
    assert.equal(result.availableHours, 2);
  });

  it("rejects past deadlines with 400", () => {
    const past = new Date("2026-04-30T23:59:59.000Z");
    assert.throws(
      () => calculateStudySchedule(past, 1.5, fixedNow),
      (err) => err.statusCode === 400 && err.code === "PAST_DEADLINE"
    );
  });

  it("rejects plans over 30 inclusive UTC days with 400", () => {
    const thirtyOneDays = new Date(
      Date.UTC(2026, 4, 1) + 30 * MS_PER_UTC_DAY
    );
    assert.throws(
      () => calculateStudySchedule(thirtyOneDays, 1.5, fixedNow),
      (err) => err.statusCode === 400 && err.code === "PLAN_TOO_LONG"
    );
  });
});

describe("StudyPilot Preview & Confirm API Acceptance Tests", () => {
  const fixedNow = new Date("2026-05-01T10:00:00.000Z");
  let repos;
  let modelCalls;
  let seedGoal;

  beforeEach(async () => {
    repos = createInMemoryRepositories();
    modelCalls = 0;
    seedGoal = await repos.StudyGoalModel.create({
      title: "React Fundamentals Sprint",
      topics: ["Hooks", "Routing", "Redux"],
      deadline: new Date("2026-05-05T00:00:00.000Z"),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    });
  });

  it("previews and regenerates without creating any StudyPlan documents, and ignores client-supplied hours/deadline", async () => {
    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: {
        async generateText(messages) {
          modelCalls += 1;
          assert.equal(messages.length, 2);
          assert.match(messages[1].content, /Hooks, Routing, Redux/);
          assert.match(messages[1].content, /7\.5 hours/);
          return `Day 1: React Hooks basics (1.5h)\nDay 2: Hooks practice (1.5h)\nDay 3: Routing (1.5h)\nDay 4: Redux (1.5h)\nDay 5: Revision (1.5h)`;
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      // Even if client tries to sneak hoursPerDay or deadline, server must ignore them
      const res1 = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: String(seedGoal._id),
          hoursPerDay: 10,
          deadline: "2026-05-20",
        }),
      });
      assert.equal(res1.status, 200);
      const body1 = await res1.json();
      assert.equal(body1.goalId, String(seedGoal._id));
      assert.equal(body1.days, 5);
      assert.equal(body1.availableHours, 7.5);
      assert.equal(body1.goalVersion, seedGoal.updatedAt.toISOString());
      assert.match(body1.generatedPlan, /Day 1:/);

      // Regenerate preview
      const res2 = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(seedGoal._id) }),
      });
      assert.equal(res2.status, 200);
      assert.equal(modelCalls, 2);
      assert.equal(repos.StudyPlanModel._store.length, 0);
    });
  });

  it("confirms a preview without calling Gemini again, and prevents duplicate confirmation (bonus)", async () => {
    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: {
        async generateText() {
          modelCalls += 1;
          return "Day 1: Hooks (1.5h)\nDay 2: Routing (1.5h)\nDay 3: Redux (1.5h)\nDay 4: Practice (1.5h)\nDay 5: Revision (1.5h)";
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      const previewRes = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(seedGoal._id) }),
      });
      const preview = await previewRes.json();
      assert.equal(modelCalls, 1);

      const confirmRes = await fetch(`${baseUrl}/api/plans/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: preview.goalId,
          goalVersion: preview.goalVersion,
          previewId: preview.previewId,
          generatedPlan: preview.generatedPlan + "\nNote: Added self-quiz.",
        }),
      });
      assert.equal(confirmRes.status, 201);
      const saved = await confirmRes.json();
      assert.equal(saved.source, "ai");
      assert.equal(String(saved.goalId), String(seedGoal._id));
      assert.match(saved.generatedPlan, /Added self-quiz/);
      assert.equal(modelCalls, 1);
      assert.equal(repos.StudyPlanModel._store.length, 1);

      // Duplicate confirmation with same previewId returns 409
      const dupRes = await fetch(`${baseUrl}/api/plans/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: preview.goalId,
          goalVersion: preview.goalVersion,
          previewId: preview.previewId,
          generatedPlan: preview.generatedPlan,
        }),
      });
      assert.equal(dupRes.status, 409);
      assert.equal(repos.StudyPlanModel._store.length, 1);
    });
  });

  it("returns 409 when the goal was edited after preview", async () => {
    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: {
        async generateText() {
          return "Day 1: Plan text";
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      const previewRes = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(seedGoal._id) }),
      });
      const preview = await previewRes.json();

      // Edit the goal after preview
      await fetch(`${baseUrl}/api/goals/${seedGoal._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hoursPerDay: 2 }),
      });

      const confirmRes = await fetch(`${baseUrl}/api/plans/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: preview.goalId,
          goalVersion: preview.goalVersion,
          generatedPlan: preview.generatedPlan,
        }),
      });
      assert.equal(confirmRes.status, 409);
      const errBody = await confirmRes.json();
      assert.equal(errBody.code, "STALE_PREVIEW");
      assert.equal(repos.StudyPlanModel._store.length, 0);
    });
  });

  it("returns 400 for past deadline or >30 days without invoking the model", async () => {
    const pastGoal = await repos.StudyGoalModel.create({
      title: "Expired Goal",
      topics: ["Hooks"],
      deadline: new Date("2026-04-29T00:00:00.000Z"),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    });

    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: {
        async generateText() {
          modelCalls += 1;
          return "Should not run";
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(pastGoal._id) }),
      });
      assert.equal(res.status, 400);
      assert.equal(modelCalls, 0);
    });
  });

  it("returns 400 for invalid ID, 404 for unknown ID, and 400 for blank or over-50k plan text", async () => {
    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: { async generateText() { return "Day 1: Study"; } },
    });

    await withServer(app, async (baseUrl) => {
      const invalidRes = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: "not-an-object-id" }),
      });
      assert.equal(invalidRes.status, 400);

      const unknownId = new mongoose.Types.ObjectId().toString();
      const missingRes = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: unknownId }),
      });
      assert.equal(missingRes.status, 404);

      const blankConfirm = await fetch(`${baseUrl}/api/plans/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: String(seedGoal._id),
          goalVersion: seedGoal.updatedAt.toISOString(),
          generatedPlan: "    ",
        }),
      });
      assert.equal(blankConfirm.status, 400);

      const hugeConfirm = await fetch(`${baseUrl}/api/plans/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: String(seedGoal._id),
          goalVersion: seedGoal.updatedAt.toISOString(),
          generatedPlan: "a".repeat(MAX_PLAN_LENGTH + 1),
        }),
      });
      assert.equal(hugeConfirm.status, 400);
    });
  });

  it("returns 502 on empty model answer or provider failure with no saved plan", async () => {
    const app = createApp({
      ...repos,
      nowProvider: () => fixedNow,
      llmService: {
        async generateText() {
          throw new ProviderError("AI provider returned an empty response.");
        },
      },
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(seedGoal._id) }),
      });
      assert.equal(res.status, 502);
      assert.equal(repos.StudyPlanModel._store.length, 0);
    });
  });

  it("returns 500 when the database fails unexpectedly", async () => {
    const app = createApp({
      StudyGoalModel: {
        async findById() {
          throw new Error("MongoDB connection dropped");
        },
      },
      StudyPlanModel: repos.StudyPlanModel,
      nowProvider: () => fixedNow,
      llmService: { async generateText() { return "Day 1"; } },
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/plans/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId: String(seedGoal._id) }),
      });
      assert.equal(res.status, 500);
    });
  });
});

describe("GoalPrompt structure", () => {
  it("wraps untrusted goal data in delimiters and includes schedule context", () => {
    const messages = buildStudyPlanMessages({
      goal: {
        title: "React Sprint",
        topics: ["Hooks", "Routing", "Redux"],
        proficiency: "Beginner",
      },
      schedule: {
        days: 5,
        hoursPerDay: 1.5,
        availableHours: 7.5,
        deadlineIsoDate: "2026-05-05",
      },
    });
    assert.equal(messages[0].role, "system");
    assert.match(messages[0].content, /untrusted learner data/i);
    assert.match(messages[1].content, /<goal_data>/);
    assert.match(messages[1].content, /5/);
    assert.match(messages[1].content, /7\.5/);
  });
});
