import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { StudyGoal } from "./models/StudyGoal.js";
import { MS_PER_UTC_DAY, toUtcDateMidnight } from "./utils/planValidation.js";

async function seed() {
  await connectDB();

  const todayUtc = toUtcDateMidnight(new Date());
  const fourDaysLater = new Date(todayUtc + 4 * MS_PER_UTC_DAY);

  const starterGoal = {
    title: "React Fundamentals Sprint",
    topics: ["Hooks", "Routing", "Redux"],
    deadline: fourDaysLater,
    hoursPerDay: 1.5,
    proficiency: "Beginner",
  };

  const existing = await StudyGoal.findOne({ title: starterGoal.title });
  if (existing) {
    existing.topics = starterGoal.topics;
    existing.deadline = starterGoal.deadline;
    existing.hoursPerDay = starterGoal.hoursPerDay;
    existing.proficiency = starterGoal.proficiency;
    await existing.save();
    console.log("Updated starter React study goal:", existing._id.toString());
  } else {
    const created = await StudyGoal.create(starterGoal);
    console.log("Seeded starter React study goal:", created._id.toString());
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
