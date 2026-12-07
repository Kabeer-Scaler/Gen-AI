import { universityInformation } from "../data/universityInfo.js";

const TOPIC_ALIASES = Object.freeze({
  exam: "examination",
  exams: "examination",
  examinations: "examination",
  fee: "fees",
  assignment: "assignments",
  scholarships: "scholarship",
});

/**
 * Looks up university policy information by topic name.
 * Normalizes case and extra whitespace, and returns a structured not-found
 * object when no matching topic exists.
 *
 * @param {string} rawTopic
 * @returns {{ found: boolean, topic: string, information?: string, message?: string }}
 */
export function lookupUniversityInformation(rawTopic) {
  if (typeof rawTopic !== "string" || rawTopic.trim() === "") {
    return {
      found: false,
      topic: "",
      message: "No valid topic was provided.",
    };
  }

  const normalized = rawTopic.trim().toLowerCase();
  const canonicalTopic = TOPIC_ALIASES[normalized] ?? normalized;

  const match = universityInformation.find(
    (entry) => entry.topic.toLowerCase() === canonicalTopic
  );

  if (!match) {
    return {
      found: false,
      topic: normalized,
      message: `No university policy information found for topic "${normalized}".`,
    };
  }

  return {
    found: true,
    topic: match.topic,
    information: match.information,
  };
}
