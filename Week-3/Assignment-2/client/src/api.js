const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export async function sendTutorMessage({ conversationId, prompt }) {
  const res = await fetch(`${API_BASE}/api/tutor/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function clearServerConversation(conversationId) {
  const res = await fetch(
    `${API_BASE}/api/tutor/conversations/${encodeURIComponent(conversationId)}`,
    { method: "DELETE" }
  );
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Failed to clear server history (${res.status})`);
  }
}
