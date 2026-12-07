import "dotenv/config";
import { createApp } from "./app.js";
import { createHelpdeskService } from "./services/helpdeskAgent.js";

const PORT = Number(process.env.PORT) || 3003;

let helpdeskService;
try {
  helpdeskService = createHelpdeskService();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(helpdeskService);

app.listen(PORT, () => {
  console.log(
    `AI University Helpdesk Agent listening on http://localhost:${PORT} (model: ${helpdeskService.model})`
  );
});
