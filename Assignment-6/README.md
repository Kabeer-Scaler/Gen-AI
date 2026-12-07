# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

Backend service built with **Express**, **dotenv**, **LangChain** (`createAgent`, `tool`), **@langchain/google** (`ChatGoogle`), **@langchain/tavily** (`TavilySearch`), and **Zod** combining internal store catalog lookups with external market price comparisons.

## Project Structure

```text
Assignment-6/
├── src/
│   ├── data/
│   │   └── productsData.js     # Immutable fictional store catalog (INR)
│   ├── services/
│   │   ├── catalogService.js   # Deterministic lookup, filter, stock, and bundle math
│   │   └── shoppingAgent.js    # Multi-tool ChatGoogle + TavilySearch agent
│   ├── tools/
│   │   └── shoppingTools.js    # search_product, filter_products, check_stock, calculate_bundle_total
│   ├── utils/
│   │   └── validation.js       # Validates POST /shopping/chat request body
│   ├── app.js                  # Express app & POST /shopping/chat route
│   └── server.js               # Entrypoint loading dotenv & starting HTTP server
├── tests/
│   └── shopping.test.js        # Unit, Zod tool, and HTTP integration tests
├── .env.example                # Environment variable template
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
   PORT=3005
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   TAVILY_API_KEY=your_actual_tavily_api_key
   ```
3. Start the server:
   ```bash
   npm start
   ```

## API Contract

### `POST /shopping/chat`

Request body:
```json
{
  "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
}
```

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
