import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { Rubric } from "./models/Rubric.js";
import { Submission } from "./models/Submission.js";

async function seed() {
  await connectDB();

  let rubric = await Rubric.findOne({ title: "REST API Project Rubric" });
  if (!rubric) {
    rubric = await Rubric.create({
      title: "REST API Project Rubric",
      assignmentInstructions:
        "Build a modular Express + Mongoose API with strict input validation, proper HTTP status codes, and clean separation of concerns.",
      criteria: [
        {
          name: "Functionality",
          description: "Endpoints implement the required contract cleanly.",
        },
        {
          name: "Validation",
          description:
            "Validates IDs, required fields, types, and bounds before database writes.",
        },
        {
          name: "Error Handling",
          description:
            "Uses centralized error handling with accurate 4xx/5xx status codes.",
        },
        {
          name: "Code Organization",
          description:
            "Separates routes, controllers, services, and models cleanly.",
        },
      ],
    });
    console.log("Seeded mock rubric:", rubric._id.toString());
  }

  const starterSubmissions = [
    {
      rubricId: rubric._id,
      projectName: "TaskFlow Express API",
      summary:
        "Implemented CRUD routes for tasks with ObjectId validation and centralized error middleware.",
      codeExcerpt: `export function createTask(req, res, next) {\n  if (!req.body?.title?.trim()) return res.status(400).json({ error: "Title required" });\n  // creates task via TaskService\n}`,
      status: "pending",
    },
    {
      rubricId: rubric._id,
      projectName: "Notes App (Summary Only)",
      summary:
        "Built a notes app with Express and MongoDB. All tests pass locally.",
      codeExcerpt: "",
      status: "pending",
    },
  ];

  for (const sub of starterSubmissions) {
    const existing = await Submission.findOne({ projectName: sub.projectName });
    if (!existing) {
      const created = await Submission.create(sub);
      console.log(`Seeded submission: ${created.projectName} -> ${created._id}`);
    }
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
