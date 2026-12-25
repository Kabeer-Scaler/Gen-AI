# Week 2 — Assignment 03: AI Project Submission Review Dashboard

An independent full-stack MERN mini-app for teaching assistants and instructors to create assignment rubrics, record synthetic project submissions, generate evidence-based AI draft reviews, compare multiple drafts (**Bonus**), and explicitly edit and approve feedback before release.

## Project Structure

- `server/` — Express + Mongoose + LangChain (`@langchain/google`)
  - `src/models/Rubric.js`, `src/models/Submission.js`, `src/models/Review.js`
  - `src/prompts/reviewPrompt.js` — separates `<authoritative_rubric>` from `<untrusted_submission>` and enforces no-fabrication / missing-evidence rules
  - `src/services/llmService.js`, `src/services/reviewService.js`
  - `src/controllers/rubricController.js`, `src/controllers/submissionController.js`, `src/controllers/reviewController.js`
  - `src/seed.js` — seeds a mock rubric (Functionality, Validation, Error Handling, Code Organization) and two synthetic submissions
  - `tests/review.test.js` — automated acceptance tests
- `client/` — React + Vite instructor dashboard with Rubric creation, Submission creation, Draft generation (including multi-draft comparison), and explicit Approval workflow.

## Setup & Run

```bash
# 1. Server
cd server
cp .env.example .env
# Set MONGODB_URI and GEMINI_API_KEY
npm install
npm run seed
npm run dev

# 2. Client
cd client
npm install
npm run dev
```

Run automated tests:
```bash
cd server
npm test
```

## API Endpoints

- `GET /api/rubrics`, `POST /api/rubrics` (201)
- `POST /api/submissions` (201), `GET /api/submissions` (200)
- `POST /api/submissions/:id/reviews` — generate and persist a `draft` review (201); never auto-approves or overwrites an approved review.
- `PATCH /api/reviews/:id/approve` — `{ finalFeedback }` → transitions review to `approved` and submission to `reviewed` (200); rejects repeat approval with HTTP 409.
- `GET /api/submissions/:id/reviews` — list drafts and approved reviews (200).

## Conceptual Reflection: Why AI Suggestions and Application State Transitions Are Different Responsibilities

An AI model's responsibility is strictly advisory: synthesizing criterion-by-criterion observations from the supplied rubric and text evidence into a `draftFeedback` string. Application state transitions—such as approving a review (`draft` → `approved`), locking against repeat approval (HTTP 409), storing the instructor's edited `finalFeedback` separately from the AI draft, and updating the parent submission (`pending` → `reviewed`)—are authoritative business-logic and accountability decisions. Keeping them separated guarantees human-in-the-loop oversight, prevents prompt-injection in student code from triggering unauthorized approvals, and preserves an immutable audit trail of what the AI drafted versus what the instructor released.

## Model Responsibilities vs. JavaScript / Database Logic

| Responsibility | Enforced By |
| --- | --- |
| Schema validation, rubric/submission lookup, `draft` vs. `approved` state machine, repeat-approval 409 | Deterministic JS + MongoDB |
| Separating `draftFeedback` from instructor-edited `finalFeedback` & updating submission to `reviewed` | Express controller (`reviewController.js`) |
| Drafting criterion-by-criterion observations & flagging missing evidence without fabricating tests/grades | LangChain / Gemini (`reviewService`) |

## Sanitized Request / Response Evidence (Synthetic Data)

1. **Generate draft review → HTTP 201:** `POST /api/submissions/:id/reviews` → `{ "_id": "...", "status": "draft", "draftFeedback": "Functionality: ..." }` (`finalFeedback` unset; submission stays `pending`).
2. **Summary-only submission (no code excerpt) → HTTP 201:** prompt explicitly passes `[No code excerpt supplied]` and draft flags `Insufficient evidence provided`.
3. **Edit & approve review → HTTP 200:** `PATCH /api/reviews/:id/approve` `{ "finalFeedback": "Instructor-approved feedback..." }` → review becomes `approved`, submission becomes `reviewed`.
4. **Repeat approval → HTTP 409:** `{ "error": "This review has already been approved...", "code": "ALREADY_APPROVED" }`.
5. **Missing rubric/submission → HTTP 404; provider failure → HTTP 502 (0 reviews created); blank approval → HTTP 400.**
