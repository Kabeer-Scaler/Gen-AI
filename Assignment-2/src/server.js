import "dotenv/config";
import { createApp } from "./app.js";
import { createInterviewEvaluator } from "./services/interviewEvaluator.js";

const PORT = Number(process.env.PORT) || 3001;

let evaluatorService;
try {
  evaluatorService = createInterviewEvaluator();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(evaluatorService);

app.listen(PORT, () => {
  console.log(
    `AI Interview Feedback System listening on http://localhost:${PORT} (model: ${evaluatorService.model})`
  );
});
