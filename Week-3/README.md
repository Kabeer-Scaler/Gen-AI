# AI Engineering — Week 3 Assignments

Three progressive milestones based on Class 4: conversation memory from scratch, multi-chat UI state, and MongoDB persistence.

| # | Folder | Milestone | Tests |
| --- | --- | --- | --- |
| 01 | `Assignment-1/` | Memory-Enabled Coding Tutor (Stateless → Global Array → Map) | 7 automated tests + `npm run trace` |
| 02 | `Assignment-2/` | Multi-Conversation AI Chat UI (UUID, React state, switching) | 5 automated tests + Vite build |
| 03 | `Assignment-3/` | Persistent AI Conversation History (MongoDB `Conversation` & `Message` + persistent UI bonus) | 5 automated tests + Vite build |

## Common Rules Followed
- Plain JavaScript, Express, LangChain (`@langchain/google`), React, and Mongoose with hand-built memory (no memory abstraction library).
- Strict ID validation (`1–100` letters, digits, hyphens, or underscores) and non-empty prompt validation.
- System prompt kept separate from historical messages; current user prompt included exactly once per invocation and saved only after a successful non-empty response.
- Synthetic local data only; limitations around RAM lifetime, authorization, concurrent turns, and unbounded context are documented in each README.
