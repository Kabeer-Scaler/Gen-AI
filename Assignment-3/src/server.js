import "dotenv/config";
import { createApp } from "./app.js";
import { createCareerResearchService } from "./services/careerAgent.js";

const PORT = Number(process.env.PORT) || 3002;

let careerService;
try {
  careerService = createCareerResearchService();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const app = createApp(careerService);

app.listen(PORT, () => {
  console.log(
    `AI Career Research Assistant listening on http://localhost:${PORT} (model: ${careerService.model})`
  );
});
