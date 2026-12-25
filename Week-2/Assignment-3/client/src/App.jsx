import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubId, setSelectedSubId] = useState("");
  const [reviews, setReviews] = useState([]);
  const [editMap, setEditMap] = useState({});

  // Create rubric state
  const [rubricTitle, setRubricTitle] = useState("");
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [criteriaText, setCriteriaText] = useState(
    "Functionality: Implements required endpoints.\nValidation: Validates IDs and inputs.\nError Handling: Proper 4xx/5xx status codes.\nCode Organization: Clean modular structure."
  );

  // Create submission state
  const [subRubricId, setSubRubricId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [summary, setSummary] = useState("");
  const [codeExcerpt, setCodeExcerpt] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedSubmission =
    submissions.find((s) => s._id === selectedSubId) || null;

  async function loadAll(selectId) {
    try {
      const [rubData, subData] = await Promise.all([
        api.listRubrics(),
        api.listSubmissions(),
      ]);
      const rList = rubData.rubrics || [];
      const sList = subData.submissions || [];
      setRubrics(rList);
      setSubmissions(sList);
      if (!subRubricId && rList.length > 0) setSubRubricId(rList[0]._id);
      if (selectId) {
        setSelectedSubId(selectId);
      } else if (!selectedSubId && sList.length > 0) {
        setSelectedSubId(sList[0]._id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadReviews(submissionId) {
    if (!submissionId) {
      setReviews([]);
      return;
    }
    try {
      const data = await api.listSubmissionReviews(submissionId);
      const list = data.reviews || [];
      setReviews(list);
      setEditMap((prev) => {
        const next = { ...prev };
        for (const r of list) {
          if (r.status === "draft" && next[r._id] === undefined) {
            next[r._id] = r.draftFeedback;
          }
        }
        return next;
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setError("");
    setNotice("");
    loadReviews(selectedSubId);
  }, [selectedSubId]);

  async function handleCreateRubric(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const criteria = criteriaText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const idx = line.indexOf(":");
          if (idx === -1) return { name: line, description: line };
          return {
            name: line.slice(0, idx).trim(),
            description: line.slice(idx + 1).trim(),
          };
        });

      const created = await api.createRubric({
        title: rubricTitle.trim(),
        assignmentInstructions: assignmentInstructions.trim(),
        criteria,
      });
      setRubricTitle("");
      setAssignmentInstructions("");
      setSubRubricId(created._id);
      setNotice(`Rubric "${created.title}" created.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSubmission(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await api.createSubmission({
        rubricId: subRubricId,
        projectName: projectName.trim(),
        summary: summary.trim(),
        codeExcerpt,
      });
      setProjectName("");
      setSummary("");
      setCodeExcerpt("");
      setNotice(`Submission "${created.projectName}" saved as pending.`);
      await loadAll(created._id);
      setTab("dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateDraft() {
    if (!selectedSubId) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await api.generateDraftReview(selectedSubId);
      setNotice(
        "AI draft review created (status: draft). Review, edit if needed, and click Approve to release."
      );
      await loadReviews(selectedSubId);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(reviewId) {
    const finalFeedback = (editMap[reviewId] || "").trim();
    if (!finalFeedback) {
      setError("Final feedback cannot be blank.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await api.approveReview(reviewId, finalFeedback);
      setNotice("Review approved and submission marked as reviewed.");
      await Promise.all([loadReviews(selectedSubId), loadAll(selectedSubId)]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <h1 style={{ margin: "0 0 4px" }}>AI Project Submission Review Dashboard</h1>
      <p className="muted" style={{ margin: "0 0 18px" }}>
        Evidence-based AI draft reviews with explicit instructor editing and approval before release.
      </p>

      <div className="tabs">
        <button
          className={`tab ${tab === "dashboard" ? "active" : ""}`}
          onClick={() => setTab("dashboard")}
        >
          Review Dashboard ({submissions.length})
        </button>
        <button
          className={`tab ${tab === "new-submission" ? "active" : ""}`}
          onClick={() => setTab("new-submission")}
        >
          + New Submission
        </button>
        <button
          className={`tab ${tab === "rubrics" ? "active" : ""}`}
          onClick={() => setTab("rubrics")}
        >
          Rubrics ({rubrics.length})
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert info">{notice}</div>}

      {tab === "dashboard" && (
        <div className="grid">
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Submissions</h2>
            {submissions.length === 0 ? (
              <p className="muted">No submissions yet. Seed the DB or add one.</p>
            ) : (
              submissions.map((sub) => (
                <div
                  key={sub._id}
                  className={`item ${sub._id === selectedSubId ? "selected" : ""}`}
                  onClick={() => setSelectedSubId(sub._id)}
                >
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong>{sub.projectName}</strong>
                    <span className={`badge ${sub.status}`}>{sub.status}</span>
                  </div>
                  <p className="muted" style={{ margin: "6px 0 0" }}>
                    {sub.summary.slice(0, 110)}
                    {sub.summary.length > 110 ? "..." : ""}
                  </p>
                </div>
              ))
            )}
          </section>

          <section className="card">
            {!selectedSubmission ? (
              <p className="muted">Select a submission to inspect and review.</p>
            ) : (
              <>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                  <h2 style={{ margin: 0 }}>{selectedSubmission.projectName}</h2>
                  <span className={`badge ${selectedSubmission.status}`}>
                    Submission: {selectedSubmission.status}
                  </span>
                </div>

                <div className="field">
                  <label>Student Summary</label>
                  <div className="pre-box">{selectedSubmission.summary}</div>
                </div>

                <div className="field">
                  <label>Code Excerpt</label>
                  <div className="pre-box" style={{ fontFamily: "monospace", fontSize: "0.84rem" }}>
                    {selectedSubmission.codeExcerpt?.trim()
                      ? selectedSubmission.codeExcerpt
                      : "[No code excerpt provided]"}
                  </div>
                </div>

                <div className="row" style={{ marginBottom: 18 }}>
                  <button type="button" onClick={handleGenerateDraft} disabled={loading}>
                    {loading
                      ? "Generating Draft..."
                      : reviews.length > 0
                      ? "Generate Another Draft (Comparison)"
                      : "Generate AI Draft Review"}
                  </button>
                  <span className="muted">
                    Drafts are never auto-approved and never overwrite approved reviews.
                  </span>
                </div>

                <h3>Reviews ({reviews.length})</h3>
                {reviews.length === 0 ? (
                  <p className="muted">No drafts generated yet.</p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev._id}
                      style={{
                        border: "1px solid #cbd5e1",
                        borderRadius: 10,
                        padding: 14,
                        marginBottom: 14,
                      }}
                    >
                      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                        <span className={`badge ${rev.status}`}>
                          Status: {rev.status.toUpperCase()}
                        </span>
                        <span className="muted">
                          Created {new Date(rev.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="field">
                        <label>AI Draft Feedback (Original)</label>
                        <div className="pre-box">{rev.draftFeedback}</div>
                      </div>

                      {rev.status === "draft" ? (
                        <>
                          <div className="field">
                            <label>Instructor Final Feedback (Editable before approval)</label>
                            <textarea
                              rows={6}
                              value={editMap[rev._id] ?? rev.draftFeedback}
                              onChange={(e) =>
                                setEditMap({ ...editMap, [rev._id]: e.target.value })
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="success"
                            onClick={() => handleApprove(rev._id)}
                            disabled={loading}
                          >
                            Approve &amp; Release Feedback
                          </button>
                        </>
                      ) : (
                        <div className="field">
                          <label>
                            Instructor-Approved Final Feedback (Approved{" "}
                            {rev.approvedAt
                              ? new Date(rev.approvedAt).toLocaleString()
                              : ""}
                            )
                          </label>
                          <div
                            className="pre-box"
                            style={{ borderColor: "#10b981", background: "#ecfdf5" }}
                          >
                            {rev.finalFeedback}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </>
            )}
          </section>
        </div>
      )}

      {tab === "new-submission" && (
        <section className="card" style={{ maxWidth: 760 }}>
          <h2 style={{ marginTop: 0 }}>Create Synthetic Submission</h2>
          <form onSubmit={handleCreateSubmission}>
            <div className="field">
              <label>Rubric</label>
              <select
                value={subRubricId}
                onChange={(e) => setSubRubricId(e.target.value)}
                required
              >
                {rubrics.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Project Name</label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="TaskFlow Express API"
                required
              />
            </div>
            <div className="field">
              <label>Submission Summary</label>
              <textarea
                rows={4}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe what the student implemented..."
                required
              />
            </div>
            <div className="field">
              <label>Selected Code Excerpt (optional)</label>
              <textarea
                className="code"
                rows={7}
                value={codeExcerpt}
                onChange={(e) => setCodeExcerpt(e.target.value)}
                placeholder="Paste selected code excerpts or leave blank to test missing-evidence handling..."
              />
            </div>
            <button type="submit" disabled={loading || !subRubricId}>
              {loading ? "Saving..." : "Save Submission"}
            </button>
          </form>
        </section>
      )}

      {tab === "rubrics" && (
        <div className="grid">
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Create Rubric</h2>
            <form onSubmit={handleCreateRubric}>
              <div className="field">
                <label>Rubric Title</label>
                <input
                  value={rubricTitle}
                  onChange={(e) => setRubricTitle(e.target.value)}
                  placeholder="REST API Project Rubric"
                  required
                />
              </div>
              <div className="field">
                <label>Assignment Instructions</label>
                <textarea
                  rows={3}
                  value={assignmentInstructions}
                  onChange={(e) => setAssignmentInstructions(e.target.value)}
                  placeholder="Describe the assignment requirements..."
                  required
                />
              </div>
              <div className="field">
                <label>Criteria (one per line: Name: Description)</label>
                <textarea
                  rows={6}
                  value={criteriaText}
                  onChange={(e) => setCriteriaText(e.target.value)}
                  required
                />
              </div>
              <button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Rubric"}
              </button>
            </form>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Saved Rubrics</h2>
            {rubrics.map((r) => (
              <div key={r._id} className="item" style={{ cursor: "default" }}>
                <strong>{r.title}</strong>
                <p className="muted" style={{ margin: "6px 0" }}>
                  {r.assignmentInstructions}
                </p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {r.criteria.map((c, idx) => (
                    <li key={idx}>
                      <strong>{c.name}:</strong> {c.description}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
