const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  listGoals: () => request("/api/goals"),
  createGoal: (payload) =>
    request("/api/goals", { method: "POST", body: JSON.stringify(payload) }),
  updateGoal: (id, payload) =>
    request(`/api/goals/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  listPlans: (goalId) =>
    request(goalId ? `/api/plans?goalId=${encodeURIComponent(goalId)}` : "/api/plans"),
  previewPlan: (goalId) =>
    request("/api/plans/preview", { method: "POST", body: JSON.stringify({ goalId }) }),
  confirmPlan: (payload) =>
    request("/api/plans/confirm", { method: "POST", body: JSON.stringify(payload) }),
};
