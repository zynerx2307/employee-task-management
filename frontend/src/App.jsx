import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./App.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8000";

const API_URL = `${API_BASE_URL}/api/v1/tasks/`;
const USERS_API_URL = `${API_BASE_URL}/api/v1/users/`;

const emptyEmployeeForm = {
  employee_id: "",
  full_name: "",
  email: "",
  phone_number: "",
  department: "",
  job_title: "",
  password: "",
};

const emptyForm = {
  title: "",
  description: "",
  assigned_to: "",
  status: "Assigned",
};

function App() {
  const navigate = useNavigate();
  const [currentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [employeeRecords, setEmployeeRecords] = useState([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [employeeSaving, setEmployeeSaving] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [employeeEditingId, setEmployeeEditingId] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(emptyEmployeeForm);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [activePage, setActivePage] = useState("Dashboard");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function loadTasks() {
    try {
      setError("");
      const response = await fetch(API_URL, { headers: getAuthHeaders() });

      if (!response.ok) {
        throw new Error("Unable to load tasks from the server.");
      }

      const data = await response.json();
      setTasks(data);
    } catch (err) {
      setError(err.message || "Something went wrong while loading tasks.");
    } finally {
      setLoading(false);
    }
  }

  function getAuthHeaders(includeJson = false) {
    const token = localStorage.getItem("access_token");
    return {
      ...(includeJson ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  async function loadEmployees() {
    try {
      setEmployeeLoading(true);
      const response = await fetch(USERS_API_URL, {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Unable to load employees. Check the employee API."
        );
      }

      const data = await response.json();
      setEmployeeRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load employees.");
    } finally {
      setEmployeeLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
    loadEmployees();
  }, []);

  const stats = useMemo(() => {
    return {
      total: tasks.length,
      assigned: tasks.filter((task) => task.status === "Assigned" || task.status === "Pending").length,
      inProgress: tasks.filter((task) => task.status === "In Progress").length,
      completed: tasks.filter((task) => task.status === "Completed").length,
      failed: tasks.filter((task) => task.status === "Failed").length,
    };
  }, [tasks]);

  const employees = useMemo(() => {
    return [...new Set(tasks.map((task) => task.assigned_to).filter(Boolean))];
  }, [tasks]);

  const activeEmployees = useMemo(
    () => employeeRecords.filter(
      (employee) => employee.role === "Employee" && employee.is_active
    ),
    [employeeRecords]
  );

  // Task records store the assigned employee's numeric user ID.
  // Resolve that ID to a readable name for the admin dashboard.
  function getEmployeeName(employeeId) {
    const employee = employeeRecords.find(
      (item) => Number(item.id) === Number(employeeId)
    );
    return employee?.full_name || (employeeId ? `Employee #${employeeId}` : "Unassigned");
  }

  const filteredEmployees = useMemo(() => {
    const employeesOnly = employeeRecords.filter(
      (employee) => employee.role === "Employee"
    );
    const search = employeeSearch.trim().toLowerCase();

    if (!search) return employeesOnly;

    return employeesOnly.filter((employee) =>
      [
        employee.employee_id,
        employee.full_name,
        employee.email,
        employee.department,
        employee.job_title,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search))
    );
  }, [employeeRecords, employeeSearch]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const search = searchTerm.toLowerCase();

      const assignedEmployeeName = getEmployeeName(task.assigned_to);
      const matchesSearch =
        task.title?.toLowerCase().includes(search) ||
        assignedEmployeeName.toLowerCase().includes(search) ||
        String(task.assigned_to ?? "").includes(search) ||
        task.description?.toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "All" ||
        task.status === statusFilter ||
        (statusFilter === "Assigned" && task.status === "Pending");

      return matchesSearch && matchesStatus;
    });
  }, [tasks, employeeRecords, searchTerm, statusFilter]);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function openCreateForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function handleEdit(task) {
    setForm({
      title: task.title || "",
      description: task.description || "",
      assigned_to: String(task.assigned_to ?? ""),
      status: "Assigned",
    });

    setEditingId(task.id);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function cancelForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const isEditing = editingId !== null;
      const url = isEditing ? `${API_URL}${editingId}` : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          assigned_to: Number(form.assigned_to),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Unable to save the task."
        );
      }

      await loadTasks();
      setMessage(isEditing ? "Task updated successfully." : "Task created successfully.");
      cancelForm();
    } catch (err) {
      setError(err.message || "Unable to save the task.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      const response = await fetch(`${API_URL}${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Unable to delete the task.");
      }

      await loadTasks();
      setMessage("Task deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete the task.");
    }
  }


  function openCreateEmployeeForm() {
    setEmployeeForm(emptyEmployeeForm);
    setEmployeeEditingId(null);
    setShowEmployeeForm(true);
    setError("");
    setMessage("");
  }

  function openEditEmployeeForm(employee) {
    setEmployeeForm({
      employee_id: employee.employee_id || "",
      full_name: employee.full_name || "",
      email: employee.email || "",
      phone_number: employee.phone_number || "",
      department: employee.department || "",
      job_title: employee.job_title || "",
      password: "",
    });
    setEmployeeEditingId(employee.id);
    setShowEmployeeForm(true);
    setError("");
    setMessage("");
  }

  function closeEmployeeForm() {
    setShowEmployeeForm(false);
    setEmployeeEditingId(null);
    setEmployeeForm(emptyEmployeeForm);
  }

  function updateEmployeeForm(event) {
    const { name, value } = event.target;
    setEmployeeForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleEmployeeSubmit(event) {
    event.preventDefault();

    try {
      setEmployeeSaving(true);
      setError("");
      setMessage("");

      const isEditing = employeeEditingId !== null;
      const url = isEditing
        ? `${USERS_API_URL}${employeeEditingId}`
        : USERS_API_URL;

      const payload = { ...employeeForm };
      if (isEditing) {
        delete payload.employee_id;
        delete payload.password;
      }

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || "Unable to save employee.");
      }

      await loadEmployees();
      setMessage(
        isEditing
          ? "Employee details updated successfully."
          : "Employee account created successfully."
      );
      closeEmployeeForm();
    } catch (err) {
      setError(err.message || "Unable to save employee.");
    } finally {
      setEmployeeSaving(false);
    }
  }

  async function toggleEmployeeStatus(employee) {
    const nextStatus = !employee.is_active;
    const action = nextStatus ? "activate" : "deactivate";
    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${employee.full_name}'s account?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${USERS_API_URL}${employee.id}/status`,
        {
          method: "PATCH",
          headers: getAuthHeaders(true),
          body: JSON.stringify({ is_active: nextStatus }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || `Unable to ${action} employee.`);
      }

      await loadEmployees();
      setMessage(
        `${employee.full_name}'s account has been ${nextStatus ? "activated" : "deactivated"}.`
      );
    } catch (err) {
      setError(err.message || "Unable to update employee status.");
    }
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  }

  const profileInitials = (currentUser.full_name || "Administrator")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  function navigateTo(page) {
    setActivePage(page);
    setSearchTerm("");
    setStatusFilter("All");
    setMessage("");
    setError("");
  }

  const pageDescription = {
    Dashboard: "Here's what's happening with your team's work.",
    Tasks: "Create, track and manage all your team's tasks.",
    Employees: "Create, view and manage employee accounts.",
    Settings: "Application information and configuration.",
    Profile: "View your account information.",
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">ET</div>
          <div>
            <h2>TaskFlow</h2>
            <span>Management Portal</span>
          </div>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <button
            className={activePage === "Dashboard" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("Dashboard")}
          >
            <span className="nav-icon">▦</span>
            Dashboard
          </button>

          <button
            className={activePage === "Tasks" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("Tasks")}
          >
            <span className="nav-icon">✓</span>
            Tasks
            <span className="nav-count">{tasks.length}</span>
          </button>

          <button
            className={activePage === "Employees" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("Employees")}
          >
            <span className="nav-icon">♙</span>
            Employees
          </button>
        </nav>

        <div className="sidebar-section-label settings-label">PREFERENCES</div>

        <nav className="sidebar-nav">
          <button
            className={activePage === "Settings" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("Settings")}
          >
            <span className="nav-icon">⚙</span>
            Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">?</div>
            <div>
              <strong>Need help?</strong>
              <span>Manage your team's work</span>
            </div>
          </div>

          <div className="profile">
            <div className="profile-avatar">{profileInitials || "U"}</div>
            <div className="profile-info">
              <strong>{currentUser.full_name || "Administrator"}</strong>
              <span>{currentUser.role || "Admin"}</span>
            </div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-right">
            <span className="system-status">
              <span className="status-dot"></span>
              System online
            </span>

            <button
              type="button"
              className="topbar-avatar profile-trigger"
              aria-label="Open profile menu"
              aria-expanded={showProfileMenu}
              onClick={() => setShowProfileMenu((previous) => !previous)}
            >
              {profileInitials || "U"}
            </button>

            {showProfileMenu && (
              <div className="account-dropdown">
                <div className="account-dropdown-heading">
                  <strong>{currentUser.full_name || "Administrator"}</strong>
                  <span>{currentUser.email || "Account menu"}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigateTo("Profile");
                    setShowProfileMenu(false);
                  }}
                >
                  <span>👤</span> My Profile
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigateTo("Settings");
                    setShowProfileMenu(false);
                  }}
                >
                  <span>⚙</span> Settings
                </button>

                <div className="dropdown-divider"></div>

                <button
                  type="button"
                  className="dropdown-logout"
                  onClick={handleLogout}
                >
                  <span>↪</span> Logout
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">OVERVIEW</p>
              <h1>{activePage}</h1>
              <p className="page-description">
                {pageDescription[activePage]}
              </p>
            </div>

            {(activePage === "Dashboard" || activePage === "Tasks") && (
              <button className="primary-button" onClick={openCreateForm}>
                <span>＋</span> Create New Task
              </button>
            )}
          </section>

          {error && (
            <div className="alert alert-error">
              <span>!</span> {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}

          {message && (
            <div className="alert alert-success">
              <span>✓</span> {message}
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          {(activePage === "Dashboard" || activePage === "Tasks") && (
            <>
              {activePage === "Dashboard" && (
                <>
                  <section className="stats-grid">
                    <div className="stat-card">
                      <div className="stat-card-top">
                        <span className="stat-icon blue">▦</span>
                        <span className="stat-label">ALL TASKS</span>
                      </div>
                      <div className="stat-value">{stats.total}</div>
                      <div className="stat-footnote">Total tasks in workspace</div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-card-top">
                        <span className="stat-icon orange">◷</span>
                        <span className="stat-label">ASSIGNED</span>
                      </div>
                      <div className="stat-value">{stats.assigned}</div>
                      <div className="stat-footnote">Waiting for employee to start</div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-card-top">
                        <span className="stat-icon purple">↗</span>
                        <span className="stat-label">IN PROGRESS</span>
                      </div>
                      <div className="stat-value">{stats.inProgress}</div>
                      <div className="stat-footnote">Currently being worked on</div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-card-top">
                        <span className="stat-icon green">✓</span>
                        <span className="stat-label">COMPLETED</span>
                      </div>
                      <div className="stat-value">{stats.completed}</div>
                      <div className="stat-footnote">Successfully completed</div>
                    </div>

                    <div className="stat-card">
                      <div className="stat-card-top">
                        <span className="stat-icon red">!</span>
                        <span className="stat-label">FAILED</span>
                      </div>
                      <div className="stat-value">{stats.failed}</div>
                      <div className="stat-footnote">Requires admin review</div>
                    </div>
                  </section>

                  <section className="overview-grid">
                    <div className="panel progress-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Task Progress</h3>
                          <p>Current status of your team's tasks</p>
                        </div>
                      </div>

                      <div className="progress-summary">
                        <strong>
                          {stats.total === 0
                            ? 0
                            : Math.round((stats.completed / stats.total) * 100)}
                          %
                        </strong>
                        <span>completion rate</span>
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${
                              stats.total === 0
                                ? 0
                                : (stats.completed / stats.total) * 100
                            }%`,
                          }}
                        ></div>
                      </div>

                      <div className="progress-legend">
                        <span><i className="legend-dot pending-dot"></i> Assigned ({stats.assigned})</span>
                        <span><i className="legend-dot progress-dot"></i> In Progress ({stats.inProgress})</span>
                        <span><i className="legend-dot completed-dot"></i> Completed ({stats.completed})</span>
                        <span><i className="legend-dot failed-dot"></i> Failed ({stats.failed})</span>
                      </div>
                    </div>

                    <div className="panel team-panel">
                      <div className="panel-heading">
                        <div>
                          <h3>Team Overview</h3>
                          <p>People assigned to tasks</p>
                        </div>
                        <span className="team-icon">♙</span>
                      </div>

                      <div className="team-number">{employees.length}</div>
                      <div className="team-caption">Unique team members</div>

                      <button
                        className="text-button"
                        onClick={() => navigateTo("Employees")}
                      >
                        View employees →
                      </button>
                    </div>
                  </section>
                </>
              )}

              <section className="panel tasks-panel">
                <div className="panel-heading tasks-heading">
                  <div>
                    <h3>{activePage === "Dashboard" ? "Recent Tasks" : "All Tasks"}</h3>
                    <p>
                      {activePage === "Dashboard"
                        ? "A quick look at your team's latest work"
                        : "Manage and update your tasks"}
                    </p>
                  </div>

                  <button className="refresh-button" onClick={loadTasks}>
                    ↻ Refresh
                  </button>
                </div>

                <div className="table-toolbar">
                  <div className="search-box">
                    <span>⌕</span>
                    <input
                      type="text"
                      placeholder="Search tasks or employees..."
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                    />
                  </div>

                  <select
                    className="filter-select"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="All">All statuses</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                {loading ? (
                  <div className="empty-state">Loading tasks...</div>
                ) : filteredTasks.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">▤</div>
                    <h4>No tasks found</h4>
                    <p>
                      {tasks.length === 0
                        ? "Create your first task to get started."
                        : "Try changing your search or filter."}
                    </p>
                    {tasks.length === 0 && (
                      <button className="primary-button" onClick={openCreateForm}>
                        ＋ Create New Task
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="tasks-table">
                      <thead>
                        <tr>
                          <th>TASK</th>
                          <th>ASSIGNED TO</th>
                          <th>STATUS</th>
                          <th className="actions-column">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(activePage === "Dashboard"
                          ? filteredTasks.slice(0, 5)
                          : filteredTasks
                        ).map((task) => (
                          <tr key={task.id}>
                            <td>
                              <div className="task-title">{task.title}</div>
                              <div className="task-description">
                                {task.description || "No description provided"}
                              </div>
                            </td>
                            <td>
                              <div className="assignee">
                                <div className="assignee-avatar">
                                  {getEmployeeName(task.assigned_to)
                                  .slice(0, 1)
                                  .toUpperCase()}
                                </div>
                                <span>{getEmployeeName(task.assigned_to)}</span>
                              </div>
                            </td>
                            <td>
                              <span className={`task-status-badge status-${(task.status || "Assigned").toLowerCase().replaceAll(" ", "-")}`}>
                                {task.status === "Pending" || !task.status ? "Assigned" : task.status}
                              </span>
                              {task.status === "Failed" && (
                                <div className="failure-reason">
                                  <strong>Reason:</strong> {task.failure_reason || "No reason was returned by the API."}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="action-buttons">
                                <button
                                  className="icon-button edit-button"
                                  title="Edit task"
                                  onClick={() => handleEdit(task)}
                                >
                                  ✎
                                </button>
                                <button
                                  className="icon-button delete-button"
                                  title="Delete task"
                                  onClick={() => handleDelete(task.id)}
                                >
                                  ×
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {activePage === "Dashboard" && filteredTasks.length > 5 && (
                  <div className="panel-footer">
                    <button
                      className="text-button"
                      onClick={() => navigateTo("Tasks")}
                    >
                      View all {filteredTasks.length} tasks →
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {activePage === "Employees" && (
            <section className="panel employees-panel">
              <div className="panel-heading">
                <div>
                  <h3>Employee Directory</h3>
                  <p>Manage employee accounts and access.</p>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  onClick={openCreateEmployeeForm}
                >
                  ＋ Add Employee
                </button>
              </div>

              <div className="table-toolbar">
                <div className="search-box">
                  <span>⌕</span>
                  <input
                    type="text"
                    placeholder="Search by name, ID, email or department..."
                    value={employeeSearch}
                    onChange={(event) => setEmployeeSearch(event.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="refresh-button"
                  onClick={loadEmployees}
                  disabled={employeeLoading}
                >
                  ↻ Refresh
                </button>
              </div>

              {employeeLoading ? (
                <div className="empty-state">Loading employees...</div>
              ) : filteredEmployees.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">♙</div>
                  <h4>No employees found</h4>
                  <p>
                    {employeeRecords.length === 0
                      ? "Create an employee account to get started."
                      : "Try another search term."}
                  </p>
                  {employeeRecords.length === 0 && (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={openCreateEmployeeForm}
                    >
                      ＋ Add First Employee
                    </button>
                  )}
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="tasks-table employee-table">
                    <thead>
                      <tr>
                        <th>EMPLOYEE</th>
                        <th>EMPLOYEE ID</th>
                        <th>DEPARTMENT</th>
                        <th>JOB TITLE</th>
                        <th>STATUS</th>
                        <th className="actions-column">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmployees.map((employee) => (
                        <tr key={employee.id}>
                          <td>
                            <div className="task-title">{employee.full_name}</div>
                            <div className="task-description">{employee.email}</div>
                          </td>
                          <td>{employee.employee_id}</td>
                          <td>{employee.department}</td>
                          <td>{employee.job_title}</td>
                          <td>
                            <span
                              className={`employee-status ${
                                employee.is_active ? "is-active" : "is-inactive"
                              }`}
                            >
                              {employee.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button
                                type="button"
                                className="icon-button edit-button"
                                title="Edit employee"
                                onClick={() => openEditEmployeeForm(employee)}
                              >
                                ✎
                              </button>
                              <button
                                type="button"
                                className="employee-status-button"
                                onClick={() => toggleEmployeeStatus(employee)}
                              >
                                {employee.is_active ? "Deactivate" : "Activate"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activePage === "Profile" && (
            <section className="panel settings-panel">
              <div className="panel-heading">
                <div>
                  <h3>My Profile</h3>
                  <p>Your account information</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Full Name</strong>
                  <p>{currentUser.full_name || "Not available"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Employee ID</strong>
                  <p>{currentUser.employee_id || "Not available"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Email</strong>
                  <p>{currentUser.email || "Not available"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Phone Number</strong>
                  <p>{currentUser.phone_number || "Not provided"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Department</strong>
                  <p>{currentUser.department || "Not available"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Job Title</strong>
                  <p>{currentUser.job_title || "Not available"}</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Role</strong>
                  <p>{currentUser.role || "Not available"}</p>
                </div>
              </div>
            </section>
          )}

          {activePage === "Settings" && (
            <section className="panel settings-panel">
              <div className="panel-heading">
                <div>
                  <h3>Application Settings</h3>
                  <p>Basic information about this project</p>
                </div>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Application</strong>
                  <p>Employee Task Management</p>
                </div>
                <span className="settings-value">TaskFlow</span>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Backend API</strong>
                  <p>FastAPI service endpoint</p>
                </div>
                <span className="settings-value">{API_BASE_URL}</span>
              </div>

              <div className="settings-row">
                <div>
                  <strong>Task database</strong>
                  <p>PostgreSQL via the backend API</p>
                </div>
                <span className="settings-value">Connected through API</span>
              </div>
            </section>
          )}
        </div>
      </main>

      {showForm && (
        <div className="modal-backdrop" onClick={cancelForm}>
          <div className="task-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">TASK MANAGEMENT</p>
                <h2>{editingId ? "Edit Task" : "Create New Task"}</h2>
                <p>Enter the details below to manage this task.</p>
              </div>
              <button className="modal-close" onClick={cancelForm}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="title">Task Title *</label>
                <input
                  id="title"
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="e.g. Prepare monthly report"
                  maxLength="200"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={form.description}
                  onChange={updateForm}
                  placeholder="Add some details about this task..."
                  rows="3"
                  maxLength="500"
                />
              </div>

              <div className="form-field">
                <label htmlFor="assigned_to">Assign To Employee *</label>
                <select
                  id="assigned_to"
                  name="assigned_to"
                  value={form.assigned_to}
                  onChange={updateForm}
                  required
                >
                  <option value="">Select an active employee</option>
                  {activeEmployees.map((employee) => (
                    <option key={employee.id} value={String(employee.id)}>
                      {employee.full_name} ({employee.employee_id})
                    </option>
                  ))}
                  {form.assigned_to &&
                    !activeEmployees.some(
                      (employee) => String(employee.id) === String(form.assigned_to)
                    ) && (
                      <option value={String(form.assigned_to)}>
                        {getEmployeeName(form.assigned_to)} (existing assignment)
                      </option>
                    )}
                </select>
                {activeEmployees.length === 0 && (
                  <small className="form-help">
                    No active employees are available. Add or activate an employee first.
                  </small>
                )}
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={cancelForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showEmployeeForm && (
        <div className="modal-backdrop" onClick={closeEmployeeForm}>
          <div
            className="task-modal employee-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <p className="eyebrow">EMPLOYEE MANAGEMENT</p>
                <h2>
                  {employeeEditingId ? "Edit Employee" : "Add New Employee"}
                </h2>
                <p>
                  {employeeEditingId
                    ? "Update the employee's information."
                    : "Create an employee account for your organization."}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={closeEmployeeForm}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleEmployeeSubmit}>
              {!employeeEditingId && (
                <div className="form-field">
                  <label htmlFor="employee_id">Employee ID *</label>
                  <input
                    id="employee_id"
                    name="employee_id"
                    value={employeeForm.employee_id}
                    onChange={updateEmployeeForm}
                    placeholder="e.g. EMP001"
                    maxLength="50"
                    required
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor="employee_full_name">Full Name *</label>
                <input
                  id="employee_full_name"
                  name="full_name"
                  value={employeeForm.full_name}
                  onChange={updateEmployeeForm}
                  placeholder="Employee full name"
                  maxLength="150"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="employee_email">Email *</label>
                <input
                  id="employee_email"
                  name="email"
                  type="email"
                  value={employeeForm.email}
                  onChange={updateEmployeeForm}
                  placeholder="employee@example.com"
                  maxLength="150"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="employee_phone">Phone Number</label>
                <input
                  id="employee_phone"
                  name="phone_number"
                  value={employeeForm.phone_number}
                  onChange={updateEmployeeForm}
                  placeholder="Phone number"
                  maxLength="20"
                />
              </div>

              <div className="form-field">
                <label htmlFor="employee_department">Department *</label>
                <input
                  id="employee_department"
                  name="department"
                  value={employeeForm.department}
                  onChange={updateEmployeeForm}
                  placeholder="e.g. Engineering"
                  maxLength="100"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="employee_job_title">Job Title *</label>
                <input
                  id="employee_job_title"
                  name="job_title"
                  value={employeeForm.job_title}
                  onChange={updateEmployeeForm}
                  placeholder="e.g. Software Engineer"
                  maxLength="100"
                  required
                />
              </div>

              {!employeeEditingId && (
                <div className="form-field">
                  <label htmlFor="employee_password">Temporary Password *</label>
                  <input
                    id="employee_password"
                    name="password"
                    type="password"
                    value={employeeForm.password}
                    onChange={updateEmployeeForm}
                    placeholder="At least 12 characters"
                    minLength="12"
                    required
                  />
                  <small className="form-help">
                    The employee can use this password to sign in.
                  </small>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeEmployeeForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={employeeSaving}
                >
                  {employeeSaving
                    ? "Saving..."
                    : employeeEditingId
                    ? "Save Changes"
                    : "Create Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;