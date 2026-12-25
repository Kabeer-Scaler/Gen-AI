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
  listRubrics: () => request("/api/rubrics"),
  createRubric: (payload) =>
    request("/api/rubrics", { method: "POST", body: JSON.stringify(payload) }),
  listSubmissions: () => request("/api/submissions"),
  createSubmission: (payload) =>
    request("/api/submissions", { method: "POST", body: JSON.stringify(payload) }),
  generateDraftReview: (submissionId) =>
    request(`/api/submissions/${encodeURIComponent(submissionId)}/reviews`, {
      method: "POST",
    }),
  listSubmissionReviews: (submissionId) =>
    request(`/api/submissions/${encodeURIComponent(submissionId)}/reviews`),
  approveReview: (reviewId, finalFeedback) =>
    request(`/api/reviews/${encodeURIComponent(reviewId)}/approve`, {
      method: "PATCH",
      body: JSON.stringify({ finalFeedback }),
    }),
};
