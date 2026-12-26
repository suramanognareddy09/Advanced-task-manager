
/* ==========================================
   TASKFLOW - COMPLETE JAVASCRIPT
========================================== */

const API_URL = "/api/tasks";

let tasks = [];
let editingTaskId = null;
let isSaving = false;

const $ = id => document.getElementById(id);

/* ==========================================
   CSRF AND API
========================================== */

function getCSRFToken() {
    return document.querySelector(
        'meta[name="csrf-token"]'
    )?.content || "";
}

async function apiRequest(url, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        "X-CSRFToken": getCSRFToken(),
        ...(options.headers || {})
    };

    const response = await fetch(url, {
        ...options,
        headers,
        credentials: "same-origin"
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        window.location.href = "/login";
        throw new Error("Please log in again.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
    }

    return data;
}

/* ==========================================
   SAFE HTML
========================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

/* ==========================================
   DATE HELPERS
========================================== */

function localDateString() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(value) {
    if (!value) return "No due date";

    const date = new Date(
        value.length === 10 ? `${value}T00:00:00` : value
    );

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function isOverdue(task) {
    return Boolean(
        task.due_date &&
        !task.completed &&
        task.due_date < localDateString()
    );
}

/* ==========================================
   TOAST NOTIFICATIONS
========================================== */

function showToast(message, type = "success") {
    let container = $("toastContainer");

    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.className = "toast-container";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");

    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(-8px)";

        setTimeout(() => toast.remove(), 250);
    }, 3000);
}

/* ==========================================
   CATEGORY FILTER
========================================== */

function updateCategoryFilter() {
    const filter = $("categoryFilter");

    if (!filter) return;

    const selected = filter.value || "all";

    const categories = [
        ...new Set(
            tasks.map(task => task.category || "General")
        )
    ].sort((a, b) => a.localeCompare(b));

    filter.innerHTML =
        '<option value="all">All categories</option>' +
        categories.map(category => `
            <option value="${escapeHTML(category)}">
                ${escapeHTML(category)}
            </option>
        `).join("");

    filter.value = categories.includes(selected) ? selected : "all";
}

/* ==========================================
   LOAD TASKS
========================================== */

async function loadTasks() {
    const taskList = $("taskList");

    if (!taskList) return;

    taskList.innerHTML = `
        <div class="empty-state">
            <p>Loading your tasks...</p>
        </div>
    `;

    try {
        tasks = await apiRequest(API_URL);

        updateStatistics();
        updateCategoryFilter();
        renderTasks();

    } catch (error) {
        taskList.innerHTML = `
            <div class="empty-state">
                <h3>Unable to load tasks</h3>
                <p>${escapeHTML(error.message)}</p>
                <button class="primary-button" id="retryTasks">
                    Try Again
                </button>
            </div>
        `;

        $("retryTasks")?.addEventListener("click", loadTasks);
    }
}

/* ==========================================
   DASHBOARD STATISTICS
========================================== */

function updateStatistics() {
    const total = tasks.length;

    const completed = tasks.filter(
        task => task.completed
    ).length;

    const pending = total - completed;

    const overdue = tasks.filter(
        task => isOverdue(task)
    ).length;

    const progress = total
        ? Math.round((completed / total) * 100)
        : 0;

    if ($("totalTasks")) {
        $("totalTasks").textContent = total;
    }

    if ($("completedTasks")) {
        $("completedTasks").textContent = completed;
    }

    if ($("pendingTasks")) {
        $("pendingTasks").textContent = pending;
    }

    if ($("overdueTasks")) {
        $("overdueTasks").textContent = overdue;
    }

    if ($("progressPercent")) {
        $("progressPercent").textContent = `${progress}%`;
    }

    if ($("progressFill")) {
        $("progressFill").style.width = `${progress}%`;
    }
}

/* ==========================================
   SEARCH AND FILTERS
========================================== */

function getFilteredTasks() {
    const search = $("searchInput")?.value.trim().toLowerCase() || "";
    const priority = $("priorityFilter")?.value || "all";
    const status = $("statusFilter")?.value || "all";
    const category = $("categoryFilter")?.value || "all";

    return tasks.filter(task => {
        const matchesSearch = [
            task.title,
            task.description,
            task.category
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );

        const matchesPriority =
            priority === "all" || task.priority === priority;

        const matchesCategory =
            category === "all" ||
            (task.category || "General") === category;

        let matchesStatus = true;

        if (status === "pending") {
            matchesStatus = !task.completed;
        } else if (status === "completed") {
            matchesStatus = task.completed;
        } else if (status === "overdue") {
            matchesStatus = isOverdue(task);
        }

        return (
            matchesSearch &&
            matchesPriority &&
            matchesCategory &&
            matchesStatus
        );
    });
}

/* ==========================================
   DISPLAY TASKS
========================================== */

function renderTasks() {
    const taskList = $("taskList");

    if (!taskList) return;

    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>No tasks found</h3>
                <p>
                    Try changing your search or filters,
                    or create a new task.
                </p>
            </div>
        `;
        return;
    }

    taskList.innerHTML = filteredTasks.map(task => {
        const priority = ["high", "medium", "low"].includes(task.priority)
            ? task.priority
            : "medium";

        const statusLabel = task.completed
            ? "Completed"
            : isOverdue(task)
                ? "Overdue"
                : "Pending";

        return `
            <article class="task-card ${task.completed ? "completed" : ""}"
                     data-task-id="${task.id}">

                <div class="task-card-header">
                    <h3 class="task-title">
                        ${escapeHTML(task.title)}
                    </h3>

                    <span class="task-badge priority-${priority}">
                        ${priority.toUpperCase()}
                    </span>
                </div>

                <p class="task-description">
                    ${escapeHTML(
                        task.description || "No description provided."
                    )}
                </p>

                <div class="task-meta">
                    <span class="task-badge">
                        ${escapeHTML(task.category || "General")}
                    </span>

                    <span class="task-badge">
                        ${statusLabel}
                    </span>

                    <span class="task-badge">
                        Due: ${escapeHTML(formatDate(task.due_date))}
                    </span>
                </div>

                <div class="task-actions">
                    <button
                        type="button"
                        data-action="complete"
                        data-id="${task.id}">
                        ${task.completed ? "↻ Reopen" : "✓ Complete"}
                    </button>

                    <button
                        type="button"
                        data-action="edit"
                        data-id="${task.id}">
                        ✎ Edit
                    </button>

                    <button
                        type="button"
                        class="delete-task"
                        data-action="delete"
                        data-id="${task.id}">
                        × Delete
                    </button>
                </div>

            </article>
        `;
    }).join("");
}

/* ==========================================
   OPEN TASK MODAL
========================================== */

function openModal(task = null) {
    const modal = $("taskModal");
    const form = $("taskForm");

    if (!modal || !form) return;

    form.reset();

    editingTaskId = task ? task.id : null;

    if ($("modalTitle")) {
        $("modalTitle").textContent = task
            ? "Edit Task"
            : "Create New Task";
    }

    if (task) {
        $("taskTitle").value = task.title || "";
        $("taskDescription").value = task.description || "";
        $("taskCategory").value = task.category || "General";
        $("taskPriority").value = task.priority || "medium";
        $("taskDueDate").value = task.due_date || "";
    }

    const button = $("saveTask");

    if (button) {
        button.textContent = task ? "Update Task" : "Save Task";
    }

    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");

    $("taskTitle")?.focus();
}

/* ==========================================
   CLOSE TASK MODAL
========================================== */

function closeModal() {
    const modal = $("taskModal");

    modal?.classList.remove("active");
    modal?.setAttribute("aria-hidden", "true");

    $("taskForm")?.reset();

    editingTaskId = null;

    const button = $("saveTask");

    if (button) {
        button.textContent = "Save Task";
        button.disabled = false;
    }
}

/* ==========================================
   CREATE AND UPDATE TASK
========================================== */

async function saveTask(event) {
    event.preventDefault();

    if (isSaving) return;

    const title = $("taskTitle").value.trim();
    const description = $("taskDescription").value.trim();
    const category = $("taskCategory").value.trim() || "General";
    const priority = $("taskPriority").value;
    const dueDate = $("taskDueDate").value;

    if (!title) {
        showToast("Please enter a task title.", "error");
        $("taskTitle").focus();
        return;
    }

    if (
        title.length > 100 ||
        description.length > 1000 ||
        category.length > 50
    ) {
        showToast("One or more fields exceed the allowed length.", "error");
        return;
    }

    const values = {
        title,
        description,
        category,
        priority,
        due_date: dueDate
    };

    const wasEditing = editingTaskId !== null;
    const taskId = editingTaskId;

    const button = $("saveTask");

    isSaving = true;

    if (button) {
        button.disabled = true;
        button.textContent = "Saving...";
    }

    try {
        if (wasEditing) {
            await apiRequest(`${API_URL}/${taskId}`, {
                method: "PUT",
                body: JSON.stringify(values)
            });

            showToast("Task updated successfully.");
        } else {
            await apiRequest(API_URL, {
                method: "POST",
                body: JSON.stringify(values)
            });

            showToast("Task created successfully.");
        }

        closeModal();
        await loadTasks();

    } catch (error) {
        showToast(error.message, "error");

    } finally {
        isSaving = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Save Task";
        }
    }
}

/* ==========================================
   COMPLETE OR REOPEN TASK
========================================== */

async function toggleTask(taskId) {
    try {
        await apiRequest(`${API_URL}/${taskId}/complete`, {
            method: "PATCH"
        });

        showToast("Task status updated.");
        await loadTasks();

    } catch (error) {
        showToast(error.message, "error");
    }
}

/* ==========================================
   EDIT TASK
========================================== */

function editTask(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) {
        showToast("Task not found.", "error");
        return;
    }

    openModal(task);
}

/* ==========================================
   DELETE TASK
========================================== */

async function deleteTask(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) return;

    const confirmed = window.confirm(
        `Are you sure you want to delete "${task.title}"?`
    );

    if (!confirmed) return;

    try {
        await apiRequest(`${API_URL}/${taskId}`, {
            method: "DELETE"
        });

        showToast("Task deleted successfully.");
        await loadTasks();

    } catch (error) {
        showToast(error.message, "error");
    }
}

/* ==========================================
   THEME MANAGEMENT
========================================== */

function applyTheme(theme) {
    const selected = theme === "light" ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", selected);

    try {
        localStorage.setItem("taskflow-theme", selected);
    } catch (error) {
        // Theme remains active for this page.
    }

    const button = $("themeToggle");

    if (button) {
        button.textContent = selected === "dark"
            ? "☀ Light Mode"
            : "☾ Dark Mode";
    }
}

function initializeTheme() {
    let theme = "dark";

    try {
        theme = localStorage.getItem("taskflow-theme") || "dark";
    } catch (error) {
        // Use dark theme if storage is unavailable.
    }

    applyTheme(theme);
}

/* ==========================================
   EVENT LISTENERS
========================================== */

function initializeApp() {
    initializeTheme();

    if ($("taskList")) {
        loadTasks();
    }

    $("addTaskButton")?.addEventListener("click", () => openModal());
    $("addTaskTop")?.addEventListener("click", () => openModal());

    $("closeModal")?.addEventListener("click", closeModal);
    $("cancelModal")?.addEventListener("click", closeModal);

    $("taskForm")?.addEventListener("submit", saveTask);

    $("taskModal")?.addEventListener("click", event => {
        if (event.target === $("taskModal")) {
            closeModal();
        }
    });

    $("searchInput")?.addEventListener("input", renderTasks);
    $("statusFilter")?.addEventListener("change", renderTasks);
    $("priorityFilter")?.addEventListener("change", renderTasks);
    $("categoryFilter")?.addEventListener("change", renderTasks);

    $("themeToggle")?.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");

        applyTheme(current === "dark" ? "light" : "dark");
    });

    // Task action buttons
    $("taskList")?.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const taskId = Number(button.dataset.id);

        if (!Number.isInteger(taskId)) return;

        const action = button.dataset.action;

        if (action === "complete") {
            toggleTask(taskId);
        } else if (action === "edit") {
            editTask(taskId);
        } else if (action === "delete") {
            deleteTask(taskId);
        }
    });

    // Escape closes the modal
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeModal();
        }
    });
}

/* ==========================================
   START APPLICATION
========================================== */

document.addEventListener("DOMContentLoaded", initializeApp);
