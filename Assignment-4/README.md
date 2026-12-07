# Assignment 04 — AI University Helpdesk Agent

Backend service built with **Express**, **dotenv**, **LangChain** (`createAgent`, `tool`), **@langchain/google** (`ChatGoogle`), and **Zod** that answers student questions using a custom internal university policy lookup tool.

## Project Structure

```text
Assignment-4/
├── src/
│   ├── data/
│   │   └── universityInfo.js     # Internal university policy records
│   ├── services/
│   │   ├── universityLookup.js   # Normalized topic lookup function
│   │   └── helpdeskAgent.js      # Reusable ChatGoogle + createAgent service
│   ├── tools/
│   │   └── universityTool.js     # Zod-validated get_university_information tool
│   ├── utils/
│   │   └── validation.js         # Validates POST /helpdesk/chat prompt
│   ├── app.js                    # Express app & POST /helpdesk/chat route
│   └── server.js                 # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── helpdesk.test.js          # Unit, tool, and HTTP integration tests
├── .env.example                  # Environment variable template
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
   PORT=3003
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /helpdesk/chat`

Request body:
```json
{
  "prompt": "What happens if my attendance is 70%?"
}
```

Success response (`200 OK`):
```json
{
  "response": "The university requires at least 75% attendance. Your attendance of 70% is below the threshold. Contact academic administration for guidance."
}
```

## Testing

Run automated tests:
```bash
npm test
```
