import "dotenv/config";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 4101;
const app = createApp();

app.listen(PORT, () => {
  console.log(`Memory-Enabled Coding Tutor listening on http://localhost:${PORT}`);
});
