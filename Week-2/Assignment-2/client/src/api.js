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
  listProfiles: () => request("/api/profiles"),
  createProfile: (payload) =>
    request("/api/profiles", { method: "POST", body: JSON.stringify(payload) }),
  generatePractice: (payload) =>
    request("/api/practice/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  reviewAnswer: (payload) =>
    request("/api/practice/review", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listReviews: (profileId) =>
    request(`/api/profiles/${encodeURIComponent(profileId)}/reviews`),
  listPracticeSets: (profileId) =>
    request(`/api/profiles/${encodeURIComponent(profileId)}/practice-sets`),
};
