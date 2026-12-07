import { tool } from "langchain";
import { z } from "zod";
import { lookupUniversityInformation } from "../services/universityLookup.js";

/**
 * Custom LangChain tool exposing internal university policy lookup.
 */
export const getUniversityInformationTool = tool(
  async ({ topic }) => {
    console.log(`[Tool: get_university_information] Requested topic: "${topic}"`);
    const result = lookupUniversityInformation(topic);
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description:
      "Retrieves official internal university policy information for a specific topic. Available topics: attendance, examination, fees, library, assignments, scholarship.",
    schema: z.object({
      topic: z
        .string()
        .min(1)
        .describe(
          "The university policy topic to look up (for example: attendance, examination, fees, library, assignments, or scholarship)."
        ),
    }),
  }
);
