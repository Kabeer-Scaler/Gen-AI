import "dotenv/config";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 4001;

async function start() {
  try {
    await connectDB();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`StudyPilot server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start StudyPilot server:", err.message);
    process.exit(1);
  }
}

start();
