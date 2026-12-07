import "dotenv/config";
import { createApp } from "./app.js";
import { createExpenseAssistantService } from "./services/expenseAgent.js";

const PORT = Number(process.env.PORT) || 3004;

let expenseService;
try {
  expenseService = createExpenseAssistantService();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(expenseService);

app.listen(PORT, () => {
  console.log(
    `AI Smart Expense Assistant listening on http://localhost:${PORT} (model: ${expenseService.model})`
  );
});
