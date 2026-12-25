# Week 2 — Assignment 01: Personalized AI Study Plan Generator (StudyPilot Extension)

A full-stack MERN extension for StudyPilot that separates AI study-plan **preview** from **confirmation/persistence**, enforces deterministic UTC calendar-day and budget rules on the server, protects against stale previews with optimistic version checks (`goal.updatedAt`), and prevents accidental duplicate saves with an idempotency key (`previewId`).

## Project Structure

- `server/` — Express + Mongoose + LangChain (`@langchain/google`) API
  - `src/models/StudyGoal.js`, `src/models/StudyPlan.js`
  - `src/utils/planValidation.js` — deterministic UTC inclusive day calculation & input validation
  - `src/prompts/goalPrompt.js` — separate prompt builder
  - `src/services/llmService.js`, `src/services/plannerService.js` — decoupled AI planner service
  - `src/controllers/goalController.js`, `src/controllers/planController.js`
  - `src/seed.js` — seeds the synthetic React goal (Hooks, Routing, Redux; +4 UTC days; 1.5 hrs/day; Beginner)
  - `tests/plans.test.js` — automated acceptance tests
- `client/` — React + Vite frontend with goal management, preview/regenerate, editable draft, stale-preview handling, and saved plan history.

## Setup & Run

```bash
# 1. Server
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI and GEMINI_API_KEY
npm install
npm run seed
npm run dev

# 2. Client (in a second terminal)
cd client
npm install
npm run dev
```

Run automated tests (no live Gemini/MongoDB required):
```bash
cd server
npm test
```

## API Endpoints

- `GET /api/goals`, `POST /api/goals`, `PATCH /api/goals/:id`
- `GET /api/plans?goalId=<id>`
- `POST /api/plans/preview` — `{ "goalId": "<id>" }` → HTTP 200 `{ goalId, days, availableHours, goalVersion, previewId, generatedPlan }` (does not write to MongoDB).
- `POST /api/plans/confirm` — `{ "goalId": "<id>", "goalVersion": "...", "generatedPlan": "...", "previewId": "..." }` → HTTP 201 saved `StudyPlan` (`source: "ai"`). Does not call Gemini again.

## Conceptual Reflection: Why a Prompt Instruction Alone Cannot Enforce a Hard Application Constraint

Prompt instructions only steer a probabilistic language model—they cannot guarantee deterministic invariants such as date arithmetic, maximum plan duration (30 days), character limits (50,000 chars), optimistic concurrency (`goalVersion`), or database write authorization. A model can miscount calendar days across timezones, hallucinate hours, return empty text, or be influenced by untrusted user input. Therefore, all hard constraints (fetching authoritative goal fields from MongoDB, UTC inclusive day math, rejecting past/>30-day deadlines, verifying `goal.updatedAt` before saving, and enforcing idempotency) must be enforced in deterministic server-side JavaScript and schema validation before and after model invocation.

## Model Responsibilities vs. JavaScript / Database Logic

| Responsibility | Enforced By |
| --- | --- |
| Authoritative goal lookup (`topics`, `deadline`, `hoursPerDay`, `proficiency`) | MongoDB + Express (`StudyGoal.findById`) |
| Inclusive UTC calendar days (1–30), total hour budget, past-deadline rejection | Deterministic JS (`calculateStudySchedule`) |
| Optimistic version check (`goal.updatedAt` → HTTP 409) & duplicate-confirm guard (`previewId`) | Express + MongoDB |
| Plain-text day-wise study plan drafting with practice and revision | LangChain / Gemini (`plannerService`) |

## Sanitized Request / Response Evidence (Synthetic Data)

1. **Preview (4 UTC days after today, 1.5 hrs/day) → HTTP 200 (0 DB writes):**
   - Request: `POST /api/plans/preview` `{ "goalId": "6630a1b2c3d4e5f6a7b8c9d0" }`
   - Response: `{ "goalId": "6630a1b2c3d4e5f6a7b8c9d0", "days": 5, "availableHours": 7.5, "goalVersion": "2026-05-01T08:00:00.000Z", "previewId": "...", "generatedPlan": "Day 1: React Hooks basics (1.5h)..." }`
2. **Confirm preview → HTTP 201 (no second Gemini call):**
   - Request: `POST /api/plans/confirm` `{ "goalId": "...", "goalVersion": "2026-05-01T08:00:00.000Z", "previewId": "...", "generatedPlan": "Day 1: ..." }`
   - Response: `{ "_id": "...", "goalId": "...", "source": "ai", "days": 5, "availableHours": 7.5, ... }`
3. **Edited goal after preview → HTTP 409:** `{ "error": "This study goal was modified after your preview was generated...", "code": "STALE_PREVIEW" }`
4. **Past deadline or >30 days → HTTP 400 (0 model calls):** `{ "error": "Goal deadline is in the past...", "code": "PAST_DEADLINE" }`
5. **Empty model output → HTTP 502 (0 DB writes):** `{ "error": "AI provider returned an empty response.", "code": "PROVIDER_ERROR" }`
