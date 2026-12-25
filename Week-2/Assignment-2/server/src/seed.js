import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { InterviewProfile } from "./models/InterviewProfile.js";

const STARTER_PROFILES = [
  {
    role: "Frontend Developer",
    experienceLevel: "Intermediate",
    topics: ["JavaScript", "React", "Browser APIs"],
  },
  {
    role: "Backend Engineer",
    experienceLevel: "Advanced",
    topics: ["Node.js", "MongoDB Indexing", "Distributed Caching"],
  },
];

async function seed() {
  await connectDB();

  for (const profile of STARTER_PROFILES) {
    const existing = await InterviewProfile.findOne({
      role: profile.role,
      experienceLevel: profile.experienceLevel,
    });
    if (!existing) {
      const created = await InterviewProfile.create(profile);
      console.log(
        `Seeded profile: ${created.role} (${created.experienceLevel}) -> ${created._id}`
      );
    } else {
      console.log(
        `Profile already exists: ${existing.role} (${existing.experienceLevel}) -> ${existing._id}`
      );
    }
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
