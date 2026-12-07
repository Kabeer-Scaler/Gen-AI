# Assignment 03 — AI Career Research Assistant

Backend service built with **Express**, **dotenv**, **LangChain** (`createAgent`), **@langchain/google** (`ChatGoogle`), and **@langchain/tavily** (`TavilySearch`) that researches current job market requirements, compares them against a student's skills, and produces a practical learning roadmap.

## Project Structure

```text
Assignment-3/
├── src/
│   ├── services/
│   │   └── careerAgent.js     # Reusable ChatGoogle + TavilySearch + createAgent
│   ├── utils/
│   │   ├── promptBuilder.js   # System research rules & student profile prompt
│   │   └── validation.js      # Request validation + optional weeksAvailable bonus
│   ├── app.js                 # Express app & POST /career/analyze route
│   └── server.js              # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── career.test.js         # Automated unit & HTTP integration tests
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
   PORT=3002
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   TAVILY_API_KEY=your_actual_tavily_api_key
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /career/analyze`

Request body:
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

Optional bonus field: `"weeksAvailable": 6` (integer 1–52; defaults to `4`).

Success response (`200 OK`):
```json
{
  "response": "..."
}
```

## Testing

Run automated tests:
```bash
npm test
```
