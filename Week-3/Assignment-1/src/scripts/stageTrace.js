/**
 * Sanitized terminal trace demonstrating model inputs across all three stages:
 *   Stage 1: Stateless (system + current user prompt only)
 *   Stage 2: Single global JS array (demonstrates shared-history leak between Chat A & Chat B)
 *   Stage 3: Map keyed by conversationId (isolated per-chat history)
 *
 * Uses synthetic data only; never logs credentials or private user data.
 */
import { buildTutorMessages } from "../prompts/tutorPrompt.js";
import { createArrayMemoryService } from "../services/arrayMemoryService.js";
import { createMapMemoryService } from "../services/mapMemoryService.js";

function summarizeMessages(messages) {
  return messages.map((m, idx) => ({
    index: idx,
    role: m.role,
    contentPreview:
      m.role === "system"
        ? "[TUTOR_SYSTEM_PROMPT]"
        : m.content.slice(0, 90),
  }));
}

function runTrace() {
  console.log("=== STAGE 1: STATELESS (System + Current Prompt Only) ===");
  const s1Turn1 = buildTutorMessages([], "My preferred language is JavaScript.");
  const s1Turn2 = buildTutorMessages([], "Which language did I say I prefer?");
  console.log("Turn 1 model input:", summarizeMessages(s1Turn1));
  console.log("Turn 2 model input:", summarizeMessages(s1Turn2));
  console.log("Observation: Turn 2 has NO prior messages, so the model cannot recall JavaScript.\n");

  console.log("=== STAGE 2: GLOBAL ARRAY (Shared-History Leak Risk) ===");
  const globalMem = createArrayMemoryService();
  globalMem.appendTurn(
    "My preferred language is JavaScript.",
    "Noted! I will use JavaScript examples."
  );
  const s2ChatBInput = buildTutorMessages(
    globalMem.getHistory(),
    "I am Learner B. Which language did I mention?"
  );
  console.log("Chat B model input (leaked Chat A!):", summarizeMessages(s2ChatBInput));
  console.log("Observation: Learner B receives Learner A's synthetic history in the model input!\n");

  console.log("=== STAGE 3: MAP KEYED BY CONVERSATION ID (Isolated) ===");
  const mapMem = createMapMemoryService();
  mapMem.appendTurn(
    "chat-A",
    "My preferred language is JavaScript.",
    "Noted! I will use JavaScript examples."
  );
  mapMem.appendTurn(
    "chat-B",
    "My preferred language is Python.",
    "Got it! I will use Python examples."
  );
  const s3ChatA = buildTutorMessages(
    mapMem.getHistory("chat-A"),
    "Which language do I prefer?"
  );
  const s3ChatB = buildTutorMessages(
    mapMem.getHistory("chat-B"),
    "Which language do I prefer?"
  );
  console.log("Chat A model input:", summarizeMessages(s3ChatA));
  console.log("Chat B model input:", summarizeMessages(s3ChatB));

  mapMem.clearConversation("chat-A");
  const s3ChatAAfterClear = buildTutorMessages(
    mapMem.getHistory("chat-A"),
    "Which language do I prefer?"
  );
  console.log("Chat A after DELETE:", summarizeMessages(s3ChatAAfterClear));
  console.log("Chat B history count after clearing A:", mapMem.getHistory("chat-B").length);
}

runTrace();
