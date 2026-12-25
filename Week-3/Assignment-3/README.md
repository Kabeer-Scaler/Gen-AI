# Week 3 — Assignment 03: Persistent AI Conversation History

Upgrades the coding tutor from in-memory `Map` storage to MongoDB-backed persistence using separate `Conversation` and `Message` Mongoose collections, exposes read-only history endpoints (`GET /api/conversations`, `GET /api/conversations/:id/messages`), and (**Bonus**) connects them to a React + Vite chat UI so conversations reopen after browser refresh or server restart.

## Data Model

- `Conversation`: `_id` (String conversationId), `title` (first prompt truncated to 100 chars via `$setOnInsert`), `createdAt`, `updatedAt`.
- `Message`: `_id` (ObjectId), `conversationId` (String reference), `role` (`user` | `assistant`), `content`, timestamps, plus a compound index `{ conversationId: 1, createdAt: 1, _id: 1 }` for deterministic chronological retrieval.

## Setup & Run

```bash
# 1. Server
cd server
cp .env.example .env
# Set MONGODB_URI and GEMINI_API_KEY
npm install
npm test
npm run dev

# 2. Client (Bonus: persistent chat UI)
cd client
npm install
npm run dev
```

## API Endpoints

- `POST /api/tutor/chat` (and alias `POST /api/ai/chat`) — `{ "conversationId": "...", "prompt": "..." }` → HTTP 200 `{ "conversationId": "...", "response": "..." }`.
- `GET /api/conversations` — returns `[{ "id": "...", "title": "...", "updatedAt": "..." }]` sorted most recently updated first (no LLM call).
- `GET /api/conversations/:id/messages` — returns `{ "conversationId": "...", "messages": [{ "role": "user", "content": "..." }] }` in chronological order; HTTP 404 for unknown conversation.

## Engineering & Security Limitations

1. **Non-atomic multi-step writes:** `saveSuccessfulTurn` upserts `Conversation` metadata and then calls `Message.insertMany([userMsg, assistantMsg])`. Without a MongoDB replica-set transaction, if the process crashes or the DB drops between those two writes, a `Conversation` document could exist with zero (or outdated) messages. We do not claim this operation is atomic.
2. **IDs do not establish ownership (Authorization):** Supplying a `conversationId` retrieves or appends to that conversation without user authentication. Production systems must authenticate users and scope every query by `userId`.
3. **Concurrency:** Two simultaneous `POST /api/tutor/chat` calls for the same `conversationId` can read the same snapshot of history and interleave writes out of intended turn order.
4. **Unbounded history growth:** Every turn appends two `Message` documents and reads the full history back into the prompt. Long-running conversations will eventually require pagination, sliding windows, or summarization.

## Sanitized Request / Response Evidence & Synthetic MongoDB Records

### Synthetic `Conversation` document
```json
{
  "_id": "conv-1",
  "title": "My preferred language is TypeScript. Explain generics briefly.",
  "createdAt": "2026-12-25T16:50:00.000Z",
  "updatedAt": "2026-12-25T16:52:00.000Z"
}
```

### Synthetic `Message` documents (indexed by `{ conversationId: 1, createdAt: 1, _id: 1 }`)
```json
[
  { "_id": "ObjectId(...01)", "conversationId": "conv-1", "role": "user", "content": "My preferred language is TypeScript.", "createdAt": "2026-12-25T16:50:00.000Z" },
  { "_id": "ObjectId(...02)", "conversationId": "conv-1", "role": "assistant", "content": "Noted! I will use TypeScript examples.", "createdAt": "2026-12-25T16:50:00.000Z" }
]
```

### How History Is Retrieved & Transformed into Model Messages
1. `Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).select("role content -_id").lean()` fetches only the matching conversation's messages in deterministic chronological order (`_id` breaks timestamp ties).
2. Each lean document is mapped strictly to `{ role, content }` (stripping MongoDB metadata).
3. `buildTutorMessages(history, currentPrompt)` constructs `[{ role: "system", content: TUTOR_SYSTEM_PROMPT }, ...history, { role: "user", content: currentPrompt }]` so the current prompt appears exactly once.
4. Only after Gemini returns a non-empty reply does `saveSuccessfulTurn` upsert `Conversation` (`$setOnInsert` keeps the original truncated title) and `insertMany` the `[user, assistant]` pair.

### Sanitized API Evidence
- `POST /api/tutor/chat` (turn 1) → HTTP 200 `{ "conversationId": "conv-1", "response": "..." }` (1 `Conversation`, 2 `Message` docs).
- `GET /api/conversations` → HTTP 200 `[{ "id": "conv-2", "title": "...", "updatedAt": "..." }, { "id": "conv-1", ... }]`.
- `GET /api/conversations/conv-1/messages` → HTTP 200 `{ "conversationId": "conv-1", "messages": [...] }`.
- `GET /api/conversations/does-not-exist/messages` → HTTP 404.
- Invalid ID (`>100` chars or invalid chars) / empty prompt → HTTP 400; provider failure → HTTP 502 (0 writes); DB down → HTTP 500.
