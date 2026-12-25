# Week 3 — Assignment 02: Multi-Conversation AI Chat UI

A React + Vite multi-conversation chat interface backed by Assignment 01's Map-based coding tutor API (`POST /api/tutor/chat` and `DELETE /api/tutor/conversations/:id`). No MongoDB or `localStorage` persistence is used or claimed in this assignment.

## Features

- Stable `crypto.randomUUID()` IDs generated in a lazy React `useState` initializer and in the **+ New Chat** handler (never per request).
- Sidebar list of local chat records (`id`, first-message `title`, `messages`) with instant switching.
- Captures the originating `conversationId` before awaiting the API call AND disables switching/sending while pending, preventing cross-chat reply leakage.
- Error handling: HTTP 502 or network failures show an error banner without fabricating an assistant message.
- **Bonus:** Supports both **Delete Local Only** (removes only from React state) and **Clear Server + Local** (calls `DELETE /api/tutor/conversations/:id` with the selected ID, then removes from React state).

## Setup & Run

1. Start the Map-backed backend from `Week-3/Assignment-1` on port `4101`:
   ```bash
   cd ../Assignment-1
   npm run dev
   ```
2. Start this React UI on port `5181`:
   ```bash
   cd client
   npm install
   npm test    # Run pure chat-state unit tests
   npm run dev
   ```

## Conceptual Reflection: UI State vs. Server RAM vs. LLM Input

- **UI State (Browser React memory):** Stores the visual chat list, titles, and displayed messages for the current tab session. Refreshing the browser clears it completely. Clicking *Delete Local Only* removes messages from UI state, but the server's `Map` still holds that ID's history.
- **Server RAM (`Map` keyed by `conversationId`):** Stores each conversation's chronological turns on the Node.js server. Calling *Clear Server + Local* deletes the entry from the server `Map` so reusing that ID starts fresh, while restarting the server wipes all entries.
- **LLM Input (`messages` array sent to Gemini):** The model itself is stateless. On every request, the server explicitly constructs `[systemPrompt, ...matchingMapHistory, currentPrompt]` and sends that array to LangChain/Gemini.
