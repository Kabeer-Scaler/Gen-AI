# AI Engineering — Week 2 Assignments

Three progressive MERN + LangChain (Gemini) assignments based on Class 3:

| # | Folder | Project | Tests |
| --- | --- | --- | --- |
| 01 | `Assignment-1/` | Personalized AI Study Plan Generator (StudyPilot extension) | 12 automated tests (`server/tests/plans.test.js`) |
| 02 | `Assignment-2/` | AI Interview Preparation Workspace | 5 automated tests (`server/tests/interview.test.js`) |
| 03 | `Assignment-3/` | AI Project Submission Review Dashboard | 6 automated tests (`server/tests/review.test.js`) |

## Common Architecture Rules Followed
- Separate layers per project: `models/`, `prompts/`, `services/`, `controllers/`, `routes/`, `utils/`, and `client/`.
- Environment variables via `.env.example` (no secrets committed; `.env`, `node_modules/`, and `dist/` are gitignored).
- Deterministic validation and DB lookups run before any LLM call; model failures return HTTP 502 with zero partial DB writes.
- Synthetic local data only (`npm run seed` in each `server/`).
