import "dotenv/config";
import { createApp } from "./app.js";
import { createShoppingAdvisorService } from "./services/shoppingAgent.js";

const PORT = Number(process.env.PORT) || 3005;

let shoppingService;
try {
  shoppingService = createShoppingAdvisorService();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(shoppingService);

app.listen(PORT, () => {
  console.log(
    `AI Shopping Advisor listening on http://localhost:${PORT} (model: ${shoppingService.model})`
  );
});
