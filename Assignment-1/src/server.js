import "dotenv/config";
import { createApp } from "./app.js";
import { createSupportService } from "./services/geminiClient.js";

const PORT = Number(process.env.PORT) || 3000;

let supportService;
try {
  supportService = createSupportService();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(supportService);

app.listen(PORT, () => {
  console.log(
    `AI Customer Support Assistant listening on http://localhost:${PORT} (model: ${supportService.model})`
  );
});
