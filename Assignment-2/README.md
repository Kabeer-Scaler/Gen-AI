# Assignment 02 — AI Interview Feedback System

Backend service built with **Express**, **dotenv**, **LangChain**, and **@langchain/google** (`ChatGoogle`) that evaluates technical interview answers and provides structured, rubric-grounded feedback.

## Project Structure

```text
Assignment-2/
├── src/
│   ├── config/
│   │   └── rubric.js              # Evaluation rubric (0-10) & scoring criteria
│   ├── services/
│   │   └── interviewEvaluator.js  # Reusable ChatGoogle client & llm.invoke()
│   ├── utils/
│   │   ├── promptBuilder.js       # Separates rubric from untrusted candidate answer
│   │   └── validation.js          # Validates required fields & optional referenceAnswer
│   ├── app.js                     # Express app & POST /interview/evaluate route
│   └── server.js                  # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── evaluate.test.js           # Automated unit & HTTP integration tests
├── .env.example                   # Environment variable template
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
   PORT=3001
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /interview/evaluate`

Request body:
```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function."
}
```

Optional bonus field: `"referenceAnswer": "..."`

Success response (`200 OK`):
```json
{
  "response": "Score: 4/10\nVerdict: Partially correct\nStrengths: ...\nMissing concepts: ...\nImproved answer: ...\nFollow-up: ..."
}
```

Validation error (`400 Bad Request`):
```json
{
  "error": "candidateAnswer must be a non-empty string."
}
```

## Testing

Run automated tests:
```bash
npm test
```
