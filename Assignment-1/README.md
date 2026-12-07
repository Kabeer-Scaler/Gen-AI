# Assignment 01 — AI Customer Support Assistant

Backend service built with **Express**, **dotenv**, and the native **@google/genai** SDK that drafts empathetic, policy-grounded customer support replies.

## Project Structure

```text
Assignment-1/
├── src/
│   ├── config/
│   │   └── policies.js        # Company policies and supported tones
│   ├── services/
│   │   └── geminiClient.js    # Reusable GoogleGenAI client & generateContent call
│   ├── utils/
│   │   ├── promptBuilder.js   # Structured prompt separating role, policy, tone & data
│   │   └── validation.js      # Input validation before any model call
│   ├── app.js                 # Express app & POST /support/reply route
│   └── server.js              # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── support.test.js        # Automated unit & HTTP integration tests
├── .env.example               # Environment variable template
├── .gitignore
└── package.json
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (already ignored by Git):
   ```env
   PORT=3000
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /support/reply`

Request body:
```json
{
  "customerName": "Rahul",
  "complaint": "I received a damaged product yesterday.",
  "tone": "professional"
}
```

Allowed `tone` values: `professional`, `friendly`, `apologetic`.

Success response (`200 OK`):
```json
{
  "response": "Dear Rahul, we apologize for the inconvenience..."
}
```

Validation error (`400 Bad Request`):
```json
{
  "error": "complaint must be a non-empty string."
}
```

Upstream / model error (`502 Bad Gateway`):
```json
{
  "error": "Unable to generate a support reply right now. Please try again later."
}
```

## Testing

Run the automated test suite:
```bash
npm test
```

Example `curl` request (Acceptance test — damaged product):
```bash
curl -X POST http://localhost:3000/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```
