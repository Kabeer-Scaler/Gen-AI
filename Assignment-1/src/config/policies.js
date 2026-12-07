/**
 * Company policies and supported response tones.
 * Kept separate from prompt formatting and request handling for easy updates.
 */
export const COMPANY_POLICIES = [
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "Damaged products are eligible for replacement after verification.",
  "Orders may be cancelled only before shipment.",
];

export const ALLOWED_TONES = Object.freeze([
  "professional",
  "friendly",
  "apologetic",
]);

export const TONE_INSTRUCTIONS = Object.freeze({
  professional:
    "Use a polite, clear, and formal business tone. Be concise, respectful, and objective.",
  friendly:
    "Use a warm, approachable, and helpful tone while remaining clear and respectful.",
  apologetic:
    "Use an empathetic, sincere, and apologetic tone that acknowledges the customer's frustration while staying accurate.",
});
