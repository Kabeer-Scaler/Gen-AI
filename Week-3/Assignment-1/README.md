# Week 3 — Assignment 01: Memory-Enabled Coding Tutor

A conversational coding tutor built with Express and LangChain (`@langchain/google`) that demonstrates the evolution from **stateless** requests → **global array** (unsafe shared history) → **Map-keyed** isolated conversation memory.

## Project Structure

- `src/prompts/tutorPrompt.js` — tutor system prompt & chronological message builder
- `src/services/arrayMemoryService.js` — Stage 2 intermediate exercise demonstrating shared-history leakage
- `src/services/mapMemoryService.js` — Stage 3 `Map`-backed per-conversation memory service
- `src/services/llmService.js` — reusable LangChain `ChatGoogle` wrapper
- `src/controllers/tutorController.js` — validates inputs, assembles messages, saves turns only after non-empty model replies
- `src/scripts/stageTrace.js` — sanitized terminal trace comparing model inputs across all 3 stages
- `tests/memoryService.test.js` — **Bonus** dependency-free unit tests for the memory services
- `tests/tutor.test.js` — API acceptance tests

## Setup & Run

```bash
cp .env.example .env
# Add your GEMINI_API_KEY
npm install
npm run trace   # View sanitized Stage 1 -> Stage 2 -> Stage 3 model input trace
npm test        # Run all unit & API acceptance tests
npm run dev     # Start server on http://localhost:4101
```

## API Endpoints

- `POST /api/tutor/stateless` — `{ "prompt": "..." }` (Stage 1 stateless demo)
- `POST /api/tutor/chat` — `{ "conversationId": "chat-1", "prompt": "..." }` → HTTP 200 `{ "conversationId": "chat-1", "response": "..." }`
- `DELETE /api/tutor/conversations/:id` — clears that conversation from RAM; returns HTTP 204.

## Conceptual Reflections

1. **Why ID-based partitioning is NOT authentication:** Anyone who knows or guesses a `conversationId` string can read or append to that conversation's context. Partitioning by ID isolates data structures, but real access control requires authenticating the caller and binding each conversation to an authenticated user identity.
2. **Why memory is lost on restart:** The `Map` lives exclusively in the Node.js process's volatile RAM. Restarting, crashing, or scaling horizontally across multiple server instances discards or fragments in-memory histories.
3. **Why the history array can grow indefinitely:** Because every successful turn appends two messages without trimming, summarization, or a sliding window, long conversations consume increasing RAM and eventually exceed the LLM's context-window token limit.
