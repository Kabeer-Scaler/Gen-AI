import React, { useEffect, useState } from "react";
import { api } from "./api.js";

const MAX_PLAN_LENGTH = 50000;

function formatDateInput(isoDate) {
  if (!isoDate) return "";
  return new Date(isoDate).toISOString().slice(0, 10);
}

export default function App() {
  const [goals, setGoals] = useState([]);
  const [selectedGoalId, setSelectedGoalId] = useState("");
  const [savedPlans, setSavedPlans] = useState([]);

  // Preview & confirm state
  const [preview, setPreview] = useState(null);
  const [draftText, setDraftText] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [staleConflict, setStaleConflict] = useState(false);

  // Create / edit goal form
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalForm, setGoalForm] = useState({
    title: "",
    topics: "",
    deadline: "",
    hoursPerDay: "1.5",
    proficiency: "Beginner",
  });

  const selectedGoal = goals.find((g) => g._id === selectedGoalId) || null;

  async function loadGoals(selectId) {
    try {
      const data = await api.listGoals();
      setGoals(data.goals || []);
      if (selectId) {
        setSelectedGoalId(selectId);
      } else if (!selectedGoalId && data.goals?.length > 0) {
        setSelectedGoalId(data.goals[0]._id);
      }
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  async function loadPlans(goalId) {
    if (!goalId) {
      setSavedPlans([]);
      return;
    }
    try {
      const data = await api.listPlans(goalId);
      setSavedPlans(data.plans || []);
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  useEffect(() => {
    loadGoals();
  }, []);

  // Reset stale preview whenever selected goal changes
  useEffect(() => {
    setPreview(null);
    setDraftText("");
    setStaleConflict(false);
    setErrorMessage("");
    setStatusMessage("");
    loadPlans(selectedGoalId);
  }, [selectedGoalId]);

  async function handlePreview() {
    if (!selectedGoalId) return;
    setLoadingPreview(true);
    setErrorMessage("");
    setStatusMessage("");
    setStaleConflict(false);
    try {
      const data = await api.previewPlan(selectedGoalId);
      setPreview(data);
      setDraftText(data.generatedPlan);
      setStatusMessage(
        "Preview generated (not yet saved). Review or edit the draft below, then click Confirm & Save."
      );
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setConfirming(true);
    setErrorMessage("");
    setStatusMessage("");
    setStaleConflict(false);
    try {
      await api.confirmPlan({
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        previewId: preview.previewId,
        generatedPlan: draftText,
      });
      setStatusMessage("Study plan confirmed and saved to MongoDB!");
      setPreview(null);
      setDraftText("");
      await loadPlans(selectedGoalId);
    } catch (err) {
      if (err.status === 409 && err.code === "STALE_PREVIEW") {
        setStaleConflict(true);
      }
      setErrorMessage(err.message);
    } finally {
      setConfirming(false);
    }
  }

  function startEditSelectedGoal() {
    if (!selectedGoal) return;
    setEditingGoal(true);
    setGoalForm({
      title: selectedGoal.title,
      topics: selectedGoal.topics.join(", "),
      deadline: formatDateInput(selectedGoal.deadline),
      hoursPerDay: String(selectedGoal.hoursPerDay),
      proficiency: selectedGoal.proficiency,
    });
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");
    const payload = {
      title: goalForm.title.trim(),
      topics: goalForm.topics
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      deadline: goalForm.deadline,
      hoursPerDay: Number(goalForm.hoursPerDay),
      proficiency: goalForm.proficiency,
    };

    try {
      if (editingGoal && selectedGoal) {
        const res = await api.updateGoal(selectedGoal._id, payload);
        await loadGoals(res.goal._id);
        setEditingGoal(false);
        setStatusMessage(
          "Goal updated. If you had an open preview, confirming it will now require a fresh preview."
        );
      } else {
        const res = await api.createGoal(payload);
        await loadGoals(res.goal._id);
        setGoalForm({
          title: "",
          topics: "",
          deadline: "",
          hoursPerDay: "1.5",
          proficiency: "Beginner",
        });
        setStatusMessage("Study goal created.");
      }
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  return (
    <div className="container">
      <header>
        <div>
          <h1>StudyPilot — AI Study Plan Generator</h1>
          <p>
            Preview a personalized day-wise plan, review or edit your draft, and confirm only when satisfied.
          </p>
        </div>
      </header>

      <div className="grid">
        {/* Left column: Saved goals + Create/Edit goal */}
        <section className="card">
          <h2>Saved Study Goals</h2>
          {goals.length === 0 ? (
            <p className="muted">No study goals yet. Seed the database or create one below.</p>
          ) : (
            goals.map((goal) => (
              <div
                key={goal._id}
                className={`goal-item ${goal._id === selectedGoalId ? "selected" : ""}`}
                onClick={() => setSelectedGoalId(goal._id)}
              >
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{goal.title}</strong>
                  <span className="badge blue">{goal.proficiency}</span>
                </div>
                <p className="muted" style={{ margin: "6px 0" }}>
                  Topics: {goal.topics.join(", ")}
                </p>
                <div className="row">
                  <span className="badge">Deadline: {formatDateInput(goal.deadline)}</span>
                  <span className="badge">{goal.hoursPerDay} hrs/day</span>
                </div>
              </div>
            ))
          )}

          {selectedGoal && (
            <div className="row" style={{ marginTop: 10, marginBottom: 18 }}>
              <button type="button" className="secondary" onClick={startEditSelectedGoal}>
                Edit Selected Goal
              </button>
            </div>
          )}

          <hr style={{ border: "none", borderTop: "1px solid #e2e8f0", margin: "16px 0" }} />

          <h3>{editingGoal ? "Edit Study Goal" : "Create Study Goal"}</h3>
          <form onSubmit={handleSaveGoal}>
            <div className="field">
              <label>Title</label>
              <input
                value={goalForm.title}
                onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                placeholder="e.g., React Fundamentals Sprint"
                required
              />
            </div>
            <div className="field">
              <label>Topics (comma-separated)</label>
              <input
                value={goalForm.topics}
                onChange={(e) => setGoalForm({ ...goalForm, topics: e.target.value })}
                placeholder="Hooks, Routing, Redux"
                required
              />
            </div>
            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>Deadline (UTC date)</label>
                <input
                  type="date"
                  value={goalForm.deadline}
                  onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })}
                  required
                />
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>Hours / Day</label>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  value={goalForm.hoursPerDay}
                  onChange={(e) => setGoalForm({ ...goalForm, hoursPerDay: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="field">
              <label>Proficiency</label>
              <select
                value={goalForm.proficiency}
                onChange={(e) => setGoalForm({ ...goalForm, proficiency: e.target.value })}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="row">
              <button type="submit">{editingGoal ? "Save Changes" : "Add Goal"}</button>
              {editingGoal && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setEditingGoal(false);
                    setGoalForm({
                      title: "",
                      topics: "",
                      deadline: "",
                      hoursPerDay: "1.5",
                      proficiency: "Beginner",
                    });
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Right column: Preview, Confirm & Saved Plans */}
        <section className="card">
          <h2>AI Study Plan Workspace</h2>

          {errorMessage && (
            <div className={`alert ${staleConflict ? "warn" : "error"}`}>
              <strong>{staleConflict ? "Stale Preview (409): " : "Error: "}</strong>
              {errorMessage}
              {staleConflict && (
                <div style={{ marginTop: 8 }}>
                  <button type="button" onClick={handlePreview} disabled={loadingPreview}>
                    Generate Fresh Preview
                  </button>
                </div>
              )}
            </div>
          )}

          {statusMessage && <div className="alert info">{statusMessage}</div>}

          <div className="row" style={{ marginBottom: 16 }}>
            <button
              type="button"
              onClick={handlePreview}
              disabled={!selectedGoalId || loadingPreview || confirming}
            >
              {loadingPreview
                ? "Generating Preview..."
                : preview
                ? "Regenerate Preview"
                : "Generate Plan Preview"}
            </button>
            <span className="muted">
              Preview &amp; regenerate never save to MongoDB.
            </span>
          </div>

          {preview && (
            <div style={{ marginBottom: 20 }}>
              <div className="row" style={{ marginBottom: 8 }}>
                <span className="badge blue">{preview.days} inclusive day(s)</span>
                <span className="badge green">{preview.availableHours} total hours</span>
                <span className="badge">Version: {preview.goalVersion}</span>
              </div>

              <div className="field">
                <label>
                  Editable Student Draft ({draftText.length.toLocaleString()} /{" "}
                  {MAX_PLAN_LENGTH.toLocaleString()} chars)
                </label>
                <textarea
                  rows={12}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                />
              </div>

              <div className="row">
                <button
                  type="button"
                  className="success"
                  onClick={handleConfirm}
                  disabled={confirming || !draftText.trim() || draftText.length > MAX_PLAN_LENGTH}
                >
                  {confirming ? "Saving..." : "Confirm & Save Plan"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setPreview(null);
                    setDraftText("");
                  }}
                >
                  Discard Preview
                </button>
              </div>
            </div>
          )}

          <h3>Saved Study Plans ({savedPlans.length})</h3>
          {savedPlans.length === 0 ? (
            <p className="muted">No saved plans for this goal yet.</p>
          ) : (
            savedPlans.map((plan) => (
              <div key={plan._id} style={{ marginBottom: 14 }}>
                <div className="row" style={{ marginBottom: 6 }}>
                  <span className="badge green">Source: {plan.source}</span>
                  {plan.days && <span className="badge">{plan.days} days</span>}
                  {plan.availableHours && (
                    <span className="badge">{plan.availableHours} hrs</span>
                  )}
                  <span className="muted">
                    Saved {new Date(plan.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="plan-box">{plan.generatedPlan}</div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
