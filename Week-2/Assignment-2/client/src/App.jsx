import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [activeTab, setActiveTab] = useState("practice");
  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [practiceSets, setPracticeSets] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Profile form
  const [role, setRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Intermediate");
  const [topicsInput, setTopicsInput] = useState("");

  // Practice generation form
  const [questionCount, setQuestionCount] = useState(5);
  const [rubricMode, setRubricMode] = useState("conceptual");
  const [latestPractice, setLatestPractice] = useState(null);

  // Answer review form
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [latestReview, setLatestReview] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedProfile =
    profiles.find((p) => p._id === selectedProfileId) || null;

  async function loadProfiles(selectId) {
    try {
      const data = await api.listProfiles();
      const list = data.profiles || [];
      setProfiles(list);
      if (selectId) {
        setSelectedProfileId(selectId);
      } else if (!selectedProfileId && list.length > 0) {
        setSelectedProfileId(list[0]._id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadProfileHistory(profileId) {
    if (!profileId) {
      setReviews([]);
      setPracticeSets([]);
      return;
    }
    try {
      const [revData, setData] = await Promise.all([
        api.listReviews(profileId),
        api.listPracticeSets(profileId),
      ]);
      setReviews(revData.reviews || []);
      setPracticeSets(setData.practiceSets || []);
      setLatestPractice((setData.practiceSets || [])[0] || null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadProfiles();
  }, []);

  useEffect(() => {
    setLatestReview(null);
    setError("");
    setNotice("");
    loadProfileHistory(selectedProfileId);
  }, [selectedProfileId]);

  async function handleCreateProfile(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await api.createProfile({
        role: role.trim(),
        experienceLevel,
        topics: topicsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setRole("");
      setTopicsInput("");
      setNotice(`Created profile "${created.role}" (${created.experienceLevel}).`);
      await loadProfiles(created._id);
      setActiveTab("practice");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateQuestions(e) {
    e.preventDefault();
    if (!selectedProfileId) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await api.generatePractice({
        profileId: selectedProfileId,
        questionCount: Number(questionCount),
        rubricMode,
      });
      setLatestPractice(created);
      setNotice("Generated and saved a new practice question set.");
      await loadProfileHistory(selectedProfileId);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReviewAnswer(e) {
    e.preventDefault();
    if (!selectedProfileId) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await api.reviewAnswer({
        profileId: selectedProfileId,
        question,
        answer,
        rubricMode,
      });
      setLatestReview(created);
      setNotice("Answer evaluated and feedback saved to history.");
      await loadProfileHistory(selectedProfileId);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <header>
        <div>
          <h1 style={{ margin: 0 }}>AI Interview Preparation Workspace</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Stateless per-call interviewer &amp; rubric evaluator backed by saved profiles and review history.
          </p>
        </div>
        {selectedProfile && (
          <div className="row">
            <span className="badge blue">{selectedProfile.role}</span>
            <span className="badge purple">{selectedProfile.experienceLevel}</span>
          </div>
        )}
      </header>

      <div className="tabs">
        <button
          className={`tab ${activeTab === "profiles" ? "active" : ""}`}
          onClick={() => setActiveTab("profiles")}
        >
          1. Profiles ({profiles.length})
        </button>
        <button
          className={`tab ${activeTab === "practice" ? "active" : ""}`}
          onClick={() => setActiveTab("practice")}
        >
          2. Practice &amp; Evaluate
        </button>
        <button
          className={`tab ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          3. Feedback History ({reviews.length})
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert info">{notice}</div>}

      {activeTab === "profiles" && (
        <div className="grid">
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Create Interview Profile</h2>
            <form onSubmit={handleCreateProfile}>
              <div className="field">
                <label>Target Role</label>
                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Frontend Developer"
                  required
                />
              </div>
              <div className="field">
                <label>Experience Level</label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="field">
                <label>Topics (comma-separated)</label>
                <input
                  value={topicsInput}
                  onChange={(e) => setTopicsInput(e.target.value)}
                  placeholder="JavaScript, React, Browser APIs"
                  required
                />
              </div>
              <button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Create Profile"}
              </button>
            </form>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Saved Profiles</h2>
            {profiles.length === 0 ? (
              <p className="muted">No profiles yet. Create one or run npm run seed.</p>
            ) : (
              profiles.map((p) => (
                <div
                  key={p._id}
                  className={`item ${p._id === selectedProfileId ? "selected" : ""}`}
                  onClick={() => setSelectedProfileId(p._id)}
                >
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong>{p.role}</strong>
                    <span className="badge blue">{p.experienceLevel}</span>
                  </div>
                  <p className="muted" style={{ margin: "6px 0 0" }}>
                    Topics: {p.topics.join(", ")}
                  </p>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === "practice" && (
        <div className="grid">
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Generate Question Set</h2>
            <div className="field">
              <label>Active Profile</label>
              <select
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
              >
                {profiles.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.role} ({p.experienceLevel}) — {p.topics.join(", ")}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleGenerateQuestions}>
              <div className="row">
                <div className="field" style={{ flex: 1 }}>
                  <label>Question Count (1–10)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(e.target.value)}
                    required
                  />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>Rubric Mode (Bonus)</label>
                  <select
                    value={rubricMode}
                    onChange={(e) => setRubricMode(e.target.value)}
                  >
                    <option value="conceptual">Conceptual Interview</option>
                    <option value="coding">Coding Interview</option>
                  </select>
                </div>
              </div>
              <button type="submit" disabled={loading || !selectedProfileId}>
                {loading ? "Generating..." : "Generate Questions"}
              </button>
            </form>

            {latestPractice && (
              <div style={{ marginTop: 18 }}>
                <div className="row" style={{ marginBottom: 6 }}>
                  <strong>Latest Question Set</strong>
                  <span className="badge purple">{latestPractice.rubricMode}</span>
                </div>
                <div className="pre-box">{latestPractice.questionsText}</div>
              </div>
            )}
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>Submit Answer for Evaluation</h2>
            <form onSubmit={handleReviewAnswer}>
              <div className="field">
                <label>Interview Question</label>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Explain closures in JavaScript"
                  required
                />
              </div>
              <div className="field">
                <label>Your Answer</label>
                <textarea
                  rows={7}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your technical answer here..."
                  required
                />
              </div>
              <button type="submit" disabled={loading || !selectedProfileId}>
                {loading ? "Evaluating..." : "Evaluate Answer"}
              </button>
            </form>

            {latestReview && (
              <div style={{ marginTop: 18 }}>
                <div className="row" style={{ marginBottom: 6 }}>
                  <strong>Evaluator Feedback</strong>
                  <span className="badge purple">{latestReview.rubricMode}</span>
                </div>
                <div className="pre-box">{latestReview.feedback}</div>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === "history" && (
        <section className="card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>Saved Feedback History</h2>
            <select
              style={{ width: "auto" }}
              value={selectedProfileId}
              onChange={(e) => setSelectedProfileId(e.target.value)}
            >
              {profiles.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.role} ({p.experienceLevel})
                </option>
              ))}
            </select>
          </div>

          {reviews.length === 0 ? (
            <p className="muted">No saved answer reviews for this profile yet.</p>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev._id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 14,
                }}
              >
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                  <strong>Q: {rev.question}</strong>
                  <div className="row">
                    <span className="badge purple">{rev.rubricMode}</span>
                    <span className="muted">
                      {new Date(rev.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
                <p style={{ margin: "0 0 8px" }}>
                  <strong>Candidate Answer:</strong> {rev.answer}
                </p>
                <div className="pre-box">{rev.feedback}</div>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
