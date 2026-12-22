import { useEffect, useMemo, useState } from "react";
import LogoutButton from "../components/LogoutButton";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8000";
const MY_TASKS_API_URL = `${API_BASE_URL}/api/v1/tasks/my`;
const TASK_ACTION_API_URL = `${API_BASE_URL}/api/v1/tasks`;

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function EmployeeDashboard() {
  const user = useMemo(() => readStoredUser(), []);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingTaskId, setSavingTaskId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [activeView, setActiveView] = useState("My Tasks");
  const [statusFilter, setStatusFilter] = useState("All");
  const [failureTask, setFailureTask] = useState(null);
  const [failureReason, setFailureReason] = useState("");

  function authHeaders(includeJson = false) {
    const token = localStorage.getItem("access_token");
    return {
      ...(includeJson ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  async function loadMyTasks() {
    try {
      setError("");
      const response = await fetch(MY_TASKS_API_URL, {
        headers: authHeaders(),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          body?.detail ||
            "Unable to load your tasks. Please check the employee task API."
        );
      }
      const data = await response.json();
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load your tasks.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyTasks();
  }, []);

  const stats = useMemo(
    () => ({
      total: tasks.length,
      assigned: tasks.filter((task) => task.status === "Assigned").length,
      inProgress: tasks.filter((task) => task.status === "In Progress").length,
      completed: tasks.filter((task) => task.status === "Completed").length,
      failed: tasks.filter((task) => task.status === "Failed").length,
    }),
    [tasks]
  );

  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) => statusFilter === "All" || task.status === statusFilter
      ),
    [tasks, statusFilter]
  );

  async function updateTaskStatus(task, status, reason = "") {
    try {
      setSavingTaskId(task.id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${TASK_ACTION_API_URL}/${task.id}/employee-status`,
        {
          method: "PATCH",
          headers: authHeaders(true),
          body: JSON.stringify({
            status,
            ...(status === "Failed" ? { failure_reason: reason.trim() } : {}),
          }),
        }
      );

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail || "Unable to update this task.");
      }

      await loadMyTasks();
      setMessage(
        status === "In Progress"
          ? "Task started. Good luck!"
          : status === "Completed"
          ? "Task marked as completed."
          : "Failure reason submitted to your Admin."
      );
      setFailureTask(null);
      setFailureReason("");
    } catch (err) {
      setError(err.message || "Unable to update this task.");
    } finally {
      setSavingTaskId(null);
    }
  }

  function submitFailure(event) {
    event.preventDefault();
    if (!failureTask || !failureReason.trim()) {
      setError("Please provide a reason before submitting.");
      return;
    }
    updateTaskStatus(failureTask, "Failed", failureReason);
  }

  function statusClass(status) {
    return `employee-status-badge employee-status-${(status || "Assigned")
      .toLowerCase()
      .replaceAll(" ", "-")}`;
  }

  return (
    <div className="employee-shell">
      <aside className="employee-sidebar">
        <div className="employee-brand">
          <div className="employee-brand-logo">ET</div>
          <div>
            <h2>TaskFlow</h2>
            <span>Employee Workspace</span>
          </div>
        </div>

        <div className="employee-nav-label">WORKSPACE</div>
        <nav className="employee-nav">
          <button
            className={activeView === "My Tasks" ? "active" : ""}
            onClick={() => setActiveView("My Tasks")}
          >
            <span>▤</span> My Tasks
            <small>{tasks.length}</small>
          </button>
          <button
            className={activeView === "My Profile" ? "active" : ""}
            onClick={() => setActiveView("My Profile")}
          >
            <span>♙</span> My Profile
          </button>
        </nav>

        <div className="employee-sidebar-bottom">
          <div className="employee-sidebar-user">
            <div className="employee-avatar">
              {(user?.full_name || "Employee")
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0].toUpperCase())
                .join("")}
            </div>
            <div>
              <strong>{user?.full_name || "Employee"}</strong>
              <span>{user?.role || "Employee"}</span>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      <main className="employee-main">
        <header className="employee-topbar">
          <div>
            <span>Workspace</span>
            <span className="employee-breadcrumb-divider">/</span>
            <strong>{activeView}</strong>
          </div>
          <span className="employee-online">
            <i /> System online
          </span>
        </header>

        <div className="employee-content">
          <section className="employee-heading">
            <div>
              <p className="employee-eyebrow">YOUR WORKSPACE</p>
              <h1>{activeView}</h1>
              <p>
                {activeView === "My Tasks"
                  ? `Welcome back, ${user?.full_name || "Employee"}. Here's your work overview.`
                  : "Your employee account information."}
              </p>
            </div>
            {activeView === "My Tasks" && (
              <button
                className="employee-refresh"
                onClick={loadMyTasks}
                disabled={loading}
              >
                ↻ Refresh tasks
              </button>
            )}
          </section>

          {error && (
            <div className="employee-alert employee-alert-error">
              {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}
          {message && (
            <div className="employee-alert employee-alert-success">
              {message}
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          {activeView === "My Tasks" && (
            <>
              <section className="employee-stats">
                <article>
                  <span>MY TASKS</span>
                  <strong>{stats.total}</strong>
                  <small>All assigned work</small>
                </article>
                <article>
                  <span>ASSIGNED</span>
                  <strong>{stats.assigned}</strong>
                  <small>Ready to start</small>
                </article>
                <article>
                  <span>IN PROGRESS</span>
                  <strong>{stats.inProgress}</strong>
                  <small>Currently working</small>
                </article>
                <article>
                  <span>COMPLETED</span>
                  <strong>{stats.completed}</strong>
                  <small>Successfully finished</small>
                </article>
                <article>
                  <span>FAILED</span>
                  <strong>{stats.failed}</strong>
                  <small>Submitted to Admin</small>
                </article>
              </section>

              <section className="employee-task-panel">
                <div className="employee-panel-heading">
                  <div>
                    <h2>Tasks assigned to me</h2>
                    <p>Work assigned directly by your Admin.</p>
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter tasks by status"
                  >
                    <option value="All">All statuses</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                {loading ? (
                  <div className="employee-empty">Loading your tasks...</div>
                ) : visibleTasks.length === 0 ? (
                  <div className="employee-empty">
                    <div>▤</div>
                    <h3>No tasks to display</h3>
                    <p>
                      {tasks.length === 0
                        ? "When your Admin assigns work to you, it will appear here."
                        : "There are no tasks in this status."}
                    </p>
                  </div>
                ) : (
                  <div className="employee-task-list">
                    {visibleTasks.map((task) => (
                      <article className="employee-task-card" key={task.id}>
                        <div className="employee-task-card-top">
                          <div>
                            <span className="employee-task-id">
                              TASK #{task.id}
                            </span>
                            <h3>{task.title}</h3>
                          </div>
                          <span className={statusClass(task.status)}>
                            {task.status}
                          </span>
                        </div>
                        <p className="employee-task-description">
                          {task.description || "No additional description provided."}
                        </p>

                        {task.status === "Failed" && (
                          <div className="employee-failure-note">
                            <strong>Your submitted reason</strong>
                            <p>{task.failure_reason || "No failure reason was returned."}</p>
                          </div>
                        )}

                        <div className="employee-task-actions">
                          {task.status === "Assigned" && (
                            <button
                              className="employee-primary-action"
                              disabled={savingTaskId === task.id}
                              onClick={() =>
                                updateTaskStatus(task, "In Progress")
                              }
                            >
                              {savingTaskId === task.id ? "Updating..." : "▶ Start Task"}
                            </button>
                          )}
                          {task.status === "In Progress" && (
                            <>
                              <button
                                className="employee-complete-action"
                                disabled={savingTaskId === task.id}
                                onClick={() =>
                                  updateTaskStatus(task, "Completed")
                                }
                              >
                                ✓ Mark Completed
                              </button>
                              <button
                                className="employee-fail-action"
                                disabled={savingTaskId === task.id}
                                onClick={() => {
                                  setFailureTask(task);
                                  setFailureReason("");
                                  setError("");
                                }}
                              >
                                Unable to Complete
                              </button>
                            </>
                          )}
                          {(task.status === "Completed" || task.status === "Failed") && (
                            <span className="employee-final-status">
                              {task.status === "Completed"
                                ? "Task completed"
                                : "Outcome submitted to Admin"}
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {activeView === "My Profile" && (
            <section className="employee-profile-panel">
              <div className="employee-panel-heading">
                <div>
                  <h2>My Profile</h2>
                  <p>Your registered employee information.</p>
                </div>
              </div>
              {[
                ["Full Name", user?.full_name],
                ["Employee ID", user?.employee_id],
                ["Email", user?.email],
                ["Phone Number", user?.phone_number],
                ["Department", user?.department],
                ["Job Title", user?.job_title],
                ["Role", user?.role],
              ].map(([label, value]) => (
                <div className="employee-profile-row" key={label}>
                  <strong>{label}</strong>
                  <span>{value || "Not provided"}</span>
                </div>
              ))}
            </section>
          )}
        </div>
      </main>

      {failureTask && (
        <div
          className="employee-modal-backdrop"
          onClick={() => setFailureTask(null)}
        >
          <section
            className="employee-failure-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="failure-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="employee-modal-heading">
              <div>
                <p className="employee-eyebrow">TASK OUTCOME</p>
                <h2 id="failure-modal-title">Unable to complete task</h2>
                <p>
                  Explain why you could not complete “{failureTask.title}”.
                  Your Admin will be able to review this reason.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFailureTask(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <form onSubmit={submitFailure}>
              <label htmlFor="failure_reason">Reason for not completing *</label>
              <textarea
                id="failure_reason"
                value={failureReason}
                onChange={(event) => setFailureReason(event.target.value)}
                placeholder="Describe the issue or blocker..."
                rows={5}
                maxLength={2000}
                required
              />
              <small>{failureReason.trim().length} / 2000 characters</small>
              <div className="employee-modal-actions">
                <button
                  type="button"
                  className="employee-cancel-action"
                  onClick={() => setFailureTask(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="employee-fail-action"
                  disabled={!failureReason.trim() || savingTaskId === failureTask.id}
                >
                  {savingTaskId === failureTask.id
                    ? "Submitting..."
                    : "Submit failure reason"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <style>{`
        .employee-shell{min-height:100vh;display:flex;background:#f5f7fb;color:#1f2937;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
        .employee-sidebar{width:250px;background:#172033;color:#fff;padding:26px 18px;display:flex;flex-direction:column;flex-shrink:0}
        .employee-brand{display:flex;align-items:center;gap:12px;padding:0 8px 34px}
        .employee-brand-logo{width:42px;height:42px;border-radius:12px;background:#4169e1;display:grid;place-items:center;font-weight:800}
        .employee-brand h2{font-size:19px;margin:0;font-weight:750}.employee-brand span{font-size:11px;color:#aab5c8}
        .employee-nav-label,.employee-eyebrow{font-size:10px;letter-spacing:1.4px;font-weight:800;color:#8b97ad}
        .employee-nav{display:grid;gap:7px;margin-top:12px}
        .employee-nav button{border:0;background:transparent;color:#c5ccda;padding:12px;border-radius:9px;text-align:left;display:flex;align-items:center;gap:12px;font-size:13px}
        .employee-nav button.active,.employee-nav button:hover{background:#2b3853;color:#fff}.employee-nav button span{font-size:17px}
        .employee-nav button small{margin-left:auto;background:#40506e;border-radius:20px;padding:2px 8px}
        .employee-sidebar-bottom{margin-top:auto;display:grid;gap:18px}.employee-sidebar-user{display:flex;align-items:center;gap:10px;border-top:1px solid #344057;padding:18px 4px 0}
        .employee-avatar{width:36px;height:36px;border-radius:50%;background:#405b9b;display:grid;place-items:center;font-size:12px;font-weight:700}
        .employee-sidebar-user strong,.employee-sidebar-user span{display:block}.employee-sidebar-user strong{font-size:12px}.employee-sidebar-user span{font-size:11px;color:#aab5c8;margin-top:3px}
        .employee-sidebar-bottom .logout-button{width:100%}
        .employee-main{min-width:0;flex:1}.employee-topbar{height:70px;background:#fff;border-bottom:1px solid #e8ebf1;padding:0 34px;display:flex;align-items:center;justify-content:space-between;font-size:12px;color:#7b8495}
        .employee-topbar strong{color:#283449}.employee-breadcrumb-divider{padding:0 10px;color:#c0c6d0}.employee-online{display:flex;align-items:center;gap:8px}.employee-online i{width:7px;height:7px;background:#22b573;border-radius:50%}
        .employee-content{padding:32px;max-width:1500px;margin:auto}.employee-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:25px}
        .employee-heading h1{font-size:28px;font-weight:750;margin:5px 0}.employee-heading p:last-child{font-size:13px;color:#7b8495;margin:0}
        .employee-refresh,.employee-task-panel select{border:1px solid #dfe4ec;background:#fff;border-radius:8px;padding:10px 13px;color:#344054;font-size:12px}
        .employee-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;margin-bottom:22px}
        .employee-stats article{background:#fff;border:1px solid #edf0f4;border-radius:12px;padding:17px;box-shadow:0 2px 8px #18243a08}
        .employee-stats article span,.employee-stats article small{display:block;color:#8791a2;font-size:10px;font-weight:750;letter-spacing:.7px}
        .employee-stats article strong{display:block;font-size:28px;margin:8px 0 3px;color:#26344b}.employee-stats article small{font-weight:400;letter-spacing:0}
        .employee-task-panel,.employee-profile-panel{background:#fff;border:1px solid #edf0f4;border-radius:13px;padding:22px;box-shadow:0 2px 8px #18243a08}
        .employee-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:18px}
        .employee-panel-heading h2{font-size:17px;margin:0 0 5px;font-weight:750}.employee-panel-heading p{font-size:12px;color:#8791a2;margin:0}
        .employee-task-list{display:grid;gap:12px}.employee-task-card{border:1px solid #e9edf3;border-radius:11px;padding:17px}
        .employee-task-card-top{display:flex;justify-content:space-between;gap:15px;align-items:flex-start}.employee-task-id{font-size:9px;color:#8993a4;font-weight:800;letter-spacing:1px}
        .employee-task-card h3{font-size:15px;margin:5px 0 0;color:#26344b}.employee-task-description{font-size:12px;line-height:1.6;color:#687386;margin:12px 0}
        .employee-status-badge,.task-status-badge{display:inline-block;border-radius:20px;padding:6px 10px;font-size:10px;font-weight:750;white-space:nowrap;background:#edf1f7;color:#526078}
        .employee-status-assigned,.status-assigned{background:#e8efff;color:#3158ae}.employee-status-in-progress,.status-in-progress{background:#fff3d9;color:#9a6900}
        .employee-status-completed,.status-completed{background:#e2f6eb;color:#18834d}.employee-status-failed,.status-failed{background:#fde8e8;color:#c23939}
        .employee-task-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:14px}
        .employee-task-actions button,.employee-modal-actions button{border:0;border-radius:7px;padding:9px 13px;font-size:11px;font-weight:700;cursor:pointer}
        .employee-primary-action{background:#315fd3;color:#fff}.employee-complete-action{background:#168653;color:#fff}.employee-fail-action{background:#fff0f0;color:#bd3333;border:1px solid #f4cccc!important}
        .employee-task-actions button:disabled,.employee-modal-actions button:disabled{opacity:.55;cursor:not-allowed}
        .employee-final-status{font-size:11px;color:#748094}.employee-failure-note{padding:12px;background:#fff6f6;border-left:3px solid #d9534f;border-radius:5px;margin-top:12px}
        .employee-failure-note strong{font-size:11px;color:#a52e2e}.employee-failure-note p{font-size:12px;color:#694343;margin:5px 0 0;white-space:pre-wrap}
        .employee-empty{text-align:center;padding:48px 15px;color:#8993a4;font-size:12px}.employee-empty div{font-size:30px}.employee-empty h3{font-size:15px;color:#344054;margin:8px 0}
        .employee-profile-row{display:flex;justify-content:space-between;gap:20px;padding:15px 4px;border-bottom:1px solid #edf0f4;font-size:12px}.employee-profile-row strong{color:#566174}.employee-profile-row span{color:#26344b;text-align:right}
        .employee-alert{padding:12px 15px;border-radius:8px;margin-bottom:15px;font-size:12px;display:flex;justify-content:space-between}.employee-alert button{border:0;background:transparent;font-size:17px}
        .employee-alert-error{background:#fff0f0;color:#b83232}.employee-alert-success{background:#e9f8ef;color:#167747}
        .employee-modal-backdrop{position:fixed;inset:0;background:#10182888;display:grid;place-items:center;padding:18px;z-index:1000}
        .employee-failure-modal{width:min(540px,100%);background:#fff;border-radius:14px;padding:24px;box-shadow:0 20px 70px #10182840}
        .employee-modal-heading{display:flex;justify-content:space-between;gap:15px}.employee-modal-heading h2{font-size:20px;margin:6px 0}.employee-modal-heading p:last-child{font-size:12px;line-height:1.6;color:#7b8495}
        .employee-modal-heading>button{border:0;background:transparent;font-size:24px;color:#7b8495;align-self:flex-start}
        .employee-failure-modal label{display:block;font-size:12px;font-weight:700;margin:16px 0 7px}.employee-failure-modal textarea{width:100%;border:1px solid #dce2eb;border-radius:8px;padding:11px;font:inherit;font-size:12px;resize:vertical}
        .employee-failure-modal small{display:block;text-align:right;color:#929aaa;font-size:10px;margin-top:5px}.employee-modal-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:18px}
        .employee-cancel-action{background:#f0f2f6;color:#526078}
        @media(max-width:1050px){.employee-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @media(max-width:760px){.employee-sidebar{width:68px;padding:20px 9px}.employee-brand{padding:0 3px 30px}.employee-brand>div:last-child,.employee-nav-label,.employee-nav button:not(.active){font-size:0}.employee-brand-logo{width:42px;flex-shrink:0}.employee-nav button{justify-content:center;font-size:0}.employee-nav button span{font-size:17px}.employee-nav button small{display:none}.employee-sidebar-user>div:last-child,.employee-sidebar-bottom .logout-button{display:none}.employee-content{padding:20px 14px}.employee-topbar{padding:0 15px}.employee-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.employee-heading{align-items:flex-start;flex-direction:column}.employee-profile-row{flex-direction:column;gap:5px}.employee-profile-row span{text-align:left}}
      `}</style>
    </div>
  );
}

export default EmployeeDashboard;
