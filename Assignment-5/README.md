# Assignment 05 — AI Smart Expense Assistant

Backend service built with **Express**, **dotenv**, **LangChain** (`createAgent`, `tool`), **@langchain/google** (`ChatGoogle`), and **Zod** that answers budgeting questions using deterministic JavaScript calculations exposed as custom tools.

## Project Structure

```text
Assignment-5/
├── src/
│   ├── data/
│   │   └── expensesData.js      # Immutable starter expenses & monthlyBudget (INR)
│   ├── services/
│   │   ├── expenseService.js    # Deterministic JS calculations & in-memory store
│   │   └── expenseAgent.js      # Reusable ChatGoogle + createAgent service
│   ├── tools/
│   │   └── expenseTools.js      # 4 required Zod tools + bonus add_expense tool
│   ├── utils/
│   │   └── validation.js        # Validates POST /expenses/chat request body
│   ├── app.js                   # Express app & POST /expenses/chat route
│   └── server.js                # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── expenses.test.js         # Unit, tool, and HTTP integration tests
├── .env.example                 # Environment variable template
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
   PORT=3004
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /expenses/chat`

Request body:
```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

Bonus: pass `"allowAddExpense": true` to explicitly authorize the `add_expense` tool for in-memory expense additions (changes reset on server restart).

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
