const STORAGE_KEYS = {
  users: "pm_users",
  session: "pm_session",
  seeded: "pm_seeded_v1"
};

const DEMO_USER = {
  name: "Demo User",
  email: "demo@flowboard.dev",
  password: "demo123"
};

const STATUS_LABELS = {
  todo: "To Do",
  inprogress: "In Progress",
  done: "Done"
};

let appState = {
  session: null,
  boards: [],
  activeBoardId: null,
  draggingTaskId: null,
  search: "",
  statusFilter: "all"
};

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "auth") {
    initAuthPage();
  }
  if (page === "dashboard") {
    initDashboardPage();
  }
});

function initAuthPage() {
  seedInitialData();

  const session = getSession();
  if (session?.isLoggedIn) {
    window.location.href = "dashboard.html";
    return;
  }

  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");

  bindAuthTabs();
  loginForm?.addEventListener("submit", onLoginSubmit);
  registerForm?.addEventListener("submit", onRegisterSubmit);
}

function bindAuthTabs() {
  const tabButtons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".auth-panel");

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      tabButtons.forEach((btn) => {
        btn.classList.remove("active");
        btn.setAttribute("aria-selected", "false");
      });
      panels.forEach((panel) => panel.classList.remove("active"));

      button.classList.add("active");
      button.setAttribute("aria-selected", "true");
      const panel = document.getElementById(button.dataset.target);
      panel?.classList.add("active");
    });
  });
}

function onRegisterSubmit(event) {
  event.preventDefault();
  const name = document.getElementById("registerName").value.trim();
  const email = document.getElementById("registerEmail").value.trim().toLowerCase();
  const password = document.getElementById("registerPassword").value.trim();

  if (!name || name.length < 2) {
    return showToast("Name must be at least 2 characters.", "error");
  }
  if (!isValidEmail(email)) {
    return showToast("Please enter a valid email address.", "error");
  }
  if (password.length < 6) {
    return showToast("Password must be at least 6 characters.", "error");
  }

  const users = getUsers();
  const exists = users.some((user) => user.email === email);
  if (exists) {
    return showToast("An account already exists with this email.", "error");
  }

  users.push({
    id: crypto.randomUUID(),
    name,
    email,
    password,
    createdAt: Date.now()
  });
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));

  showToast("Registration successful. Please login.", "success");
  event.target.reset();
  document.getElementById("loginTabBtn")?.click();
}

function onLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value.trim();

  if (!isValidEmail(email) || password.length < 6) {
    return showToast("Please enter valid credentials.", "error");
  }

  const user = getUsers().find((item) => item.email === email && item.password === password);
  if (!user) {
    return showToast("Incorrect email or password.", "error");
  }

  const overlay = document.getElementById("loadingOverlay");
  showLoading(overlay, true);

  setTimeout(() => {
    const session = {
      isLoggedIn: true,
      name: user.name,
      email: user.email,
      loginAt: Date.now()
    };
    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
    ensureUserHasStarterBoards(user.email);
    window.location.href = "dashboard.html";
  }, 500);
}

function initDashboardPage() {
  const session = getSession();
  if (!session?.isLoggedIn) {
    window.location.href = "index.html";
    return;
  }

  appState.session = session;
  ensureUserHasStarterBoards(session.email);
  appState.boards = getBoards();
  appState.activeBoardId = getCurrentBoardId();

  if (appState.boards.length > 0 && !getActiveBoard()) {
    appState.activeBoardId = appState.boards[0].id;
    setCurrentBoardId(appState.activeBoardId);
  }

  bindDashboardEvents();
  hydrateDashboard();

  const overlay = document.getElementById("loadingOverlay");
  showLoading(overlay, true);
  setTimeout(() => showLoading(overlay, false), 350);
}

function bindDashboardEvents() {
  document.getElementById("logoutBtn")?.addEventListener("click", logout);

  document.getElementById("newBoardBtn")?.addEventListener("click", () => {
    openModal("boardModal");
  });

  document.getElementById("closeBoardModal")?.addEventListener("click", () => {
    closeModal("boardModal");
  });

  document.getElementById("boardForm")?.addEventListener("submit", onCreateBoard);

  document.getElementById("closeTaskModal")?.addEventListener("click", () => {
    closeModal("taskModal");
  });

  document.getElementById("taskForm")?.addEventListener("submit", onSaveTask);

  document.querySelectorAll(".add-task-btn").forEach((button) => {
    button.addEventListener("click", () => {
      if (!getActiveBoard()) {
        showToast("Create or select a board first.", "error");
        return;
      }
      openTaskModal({ status: button.dataset.status });
    });
  });

  document.getElementById("searchInput")?.addEventListener("input", (event) => {
    appState.search = event.target.value.trim().toLowerCase();
    renderTasks();
  });

  document.getElementById("statusFilter")?.addEventListener("change", (event) => {
    appState.statusFilter = event.target.value;
    renderTasks();
  });

  bindDragAndDrop();
}

function hydrateDashboard() {
  document.getElementById("navUserName").textContent = appState.session.name;
  renderBoards();
  renderBoardHeader();
  renderTasks();
  renderDashboardSummary();
}

function onCreateBoard(event) {
  event.preventDefault();
  const nameInput = document.getElementById("boardName");
  const boardName = nameInput.value.trim();

  if (boardName.length < 2) {
    return showToast("Board name must be at least 2 characters.", "error");
  }

  const board = {
    id: crypto.randomUUID(),
    name: boardName,
    createdAt: Date.now(),
    tasks: []
  };

  appState.boards.unshift(board);
  appState.activeBoardId = board.id;
  persistBoards();
  setCurrentBoardId(board.id);

  event.target.reset();
  closeModal("boardModal");
  renderBoards();
  renderBoardHeader();
  renderTasks();
  showToast("Board created.", "success");
}

function renderBoards() {
  const boardsList = document.getElementById("boardsList");
  const emptyPanel = document.getElementById("boardsEmpty");
  boardsList.innerHTML = "";

  if (appState.boards.length === 0) {
    emptyPanel.classList.remove("hidden");
    return;
  }
  emptyPanel.classList.add("hidden");

  appState.boards.forEach((board) => {
    const li = document.createElement("li");
    li.className = `board-item ${board.id === appState.activeBoardId ? "active" : ""}`;

    const title = document.createElement("span");
    title.className = "board-title";
    title.textContent = board.name;
    title.addEventListener("click", () => {
      appState.activeBoardId = board.id;
      setCurrentBoardId(board.id);
      renderBoards();
      renderBoardHeader();
      renderTasks();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-board";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      deleteBoard(board.id);
    });

    li.append(title, deleteBtn);
    boardsList.appendChild(li);
  });
}

function deleteBoard(boardId) {
  const target = appState.boards.find((board) => board.id === boardId);
  if (!target) {
    return;
  }

  const accepted = window.confirm(`Delete board \"${target.name}\" and all its tasks?`);
  if (!accepted) {
    return;
  }

  appState.boards = appState.boards.filter((board) => board.id !== boardId);

  if (appState.activeBoardId === boardId) {
    appState.activeBoardId = appState.boards[0]?.id || null;
    setCurrentBoardId(appState.activeBoardId);
  }

  persistBoards();
  renderBoards();
  renderBoardHeader();
  renderTasks();
  showToast("Board deleted.", "success");
}

function renderBoardHeader() {
  const title = document.getElementById("activeBoardTitle");
  const meta = document.getElementById("boardMeta");
  const board = getActiveBoard();

  if (!board) {
    title.textContent = "Select a board";
    meta.textContent = "No board selected";
    return;
  }

  title.textContent = board.name;
  meta.textContent = `${board.tasks.length} task${board.tasks.length === 1 ? "" : "s"}`;
  renderDashboardSummary();
}

function openTaskModal({ status = "todo", task = null } = {}) {
  const titleEl = document.getElementById("taskModalTitle");
  const idInput = document.getElementById("taskId");
  const statusInput = document.getElementById("taskStatus");
  const taskTitle = document.getElementById("taskTitle");
  const taskDescription = document.getElementById("taskDescription");
  const taskDate = document.getElementById("taskDate");

  if (task) {
    titleEl.textContent = "Edit Task";
    idInput.value = task.id;
    statusInput.value = task.status;
    taskTitle.value = task.title;
    taskDescription.value = task.description || "";
    taskDate.value = task.dueDate || "";
  } else {
    titleEl.textContent = "Add Task";
    idInput.value = "";
    statusInput.value = status;
    taskTitle.value = "";
    taskDescription.value = "";
    taskDate.value = "";
  }

  openModal("taskModal");
}

function onSaveTask(event) {
  event.preventDefault();
  const board = getActiveBoard();
  if (!board) {
    return showToast("Select a board first.", "error");
  }

  const taskId = document.getElementById("taskId").value;
  const status = document.getElementById("taskStatus").value;
  const title = document.getElementById("taskTitle").value.trim();
  const description = document.getElementById("taskDescription").value.trim();
  const dueDate = document.getElementById("taskDate").value;

  if (title.length < 2) {
    return showToast("Task title must be at least 2 characters.", "error");
  }

  if (taskId) {
    const existingTask = board.tasks.find((task) => task.id === taskId);
    if (!existingTask) {
      return showToast("Task not found.", "error");
    }

    existingTask.title = title;
    existingTask.description = description;
    existingTask.dueDate = dueDate;
    existingTask.status = status;
    existingTask.updatedAt = Date.now();
    showToast("Task updated.", "success");
  } else {
    board.tasks.unshift({
      id: crypto.randomUUID(),
      title,
      description,
      dueDate,
      status,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    showToast("Task added.", "success");
  }

  persistBoards();
  closeModal("taskModal");
  renderBoardHeader();
  renderTasks();
}

function renderTasks() {
  document.querySelectorAll(".drop-zone").forEach((zone) => {
    zone.innerHTML = "";
  });

  const board = getActiveBoard();
  const tasksEmpty = document.getElementById("tasksEmpty");
  const kanban = document.getElementById("kanbanBoard");

  if (!board) {
    tasksEmpty.classList.remove("hidden");
    kanban.classList.add("hidden");
    return;
  }

  const tasks = board.tasks.filter((task) => {
    const matchesStatus = appState.statusFilter === "all" || task.status === appState.statusFilter;
    const query = appState.search;
    const matchesSearch = !query
      || task.title.toLowerCase().includes(query)
      || (task.description || "").toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  if (tasks.length === 0) {
    tasksEmpty.classList.remove("hidden");
    kanban.classList.remove("hidden");
  } else {
    tasksEmpty.classList.add("hidden");
    kanban.classList.remove("hidden");
  }

  tasks.forEach((task) => {
    const zone = document.querySelector(`.drop-zone[data-status='${task.status}']`);
    if (!zone) {
      return;
    }
    zone.appendChild(createTaskCard(task));
  });

  renderDashboardSummary();
}

function renderDashboardSummary() {
  const statBoards = document.getElementById("statBoards");
  const statTasks = document.getElementById("statTasks");
  const statDone = document.getElementById("statDone");
  const statProgress = document.getElementById("statProgress");
  const activityList = document.getElementById("activityList");
  const upcomingList = document.getElementById("upcomingList");
  const healthText = document.getElementById("healthText");

  if (!statBoards || !statTasks || !statDone || !statProgress || !activityList || !upcomingList || !healthText) {
    return;
  }

  const allTasks = appState.boards.flatMap((board) => board.tasks || []);
  const doneTasks = allTasks.filter((task) => task.status === "done").length;
  const progress = allTasks.length ? Math.round((doneTasks / allTasks.length) * 100) : 0;

  statBoards.textContent = String(appState.boards.length);
  statTasks.textContent = String(allTasks.length);
  statDone.textContent = String(doneTasks);
  statProgress.textContent = `${progress}%`;

  const activeBoard = getActiveBoard();
  const boardTasks = activeBoard?.tasks || [];

  const recent = [...boardTasks]
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, 4);

  activityList.innerHTML = "";
  if (!recent.length) {
    activityList.appendChild(createInsightItem("No recent task activity", "Create or update a task to see timeline updates."));
  } else {
    recent.forEach((task) => {
      activityList.appendChild(createInsightItem(task.title, `Currently in ${STATUS_LABELS[task.status]}`));
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = [...boardTasks]
    .filter((task) => task.dueDate && task.dueDate >= today && task.status !== "done")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  upcomingList.innerHTML = "";
  if (!upcoming.length) {
    upcomingList.appendChild(createInsightItem("No upcoming deadlines", "All clear. Add due dates to track target delivery."));
  } else {
    upcoming.forEach((task) => {
      upcomingList.appendChild(createInsightItem(task.title, `Due ${formatDate(task.dueDate)}`));
    });
  }

  if (!activeBoard) {
    healthText.textContent = "Select a board to view workflow quality.";
    return;
  }

  const todoCount = boardTasks.filter((task) => task.status === "todo").length;
  const inProgressCount = boardTasks.filter((task) => task.status === "inprogress").length;
  const doneCount = boardTasks.filter((task) => task.status === "done").length;

  if (!boardTasks.length) {
    healthText.textContent = "This board is empty. Add tasks to start tracking velocity.";
  } else if (inProgressCount > todoCount + doneCount) {
    healthText.textContent = "Workload is heavy in progress. Consider completing or splitting active tasks.";
  } else if (doneCount >= inProgressCount) {
    healthText.textContent = "Great momentum. Completed items are keeping pace with active work.";
  } else {
    healthText.textContent = "Healthy flow. Keep balancing planned work and execution.";
  }
}

function createInsightItem(title, subtitle) {
  const li = document.createElement("li");
  li.className = "insight-item";

  const heading = document.createElement("p");
  heading.textContent = title;

  const meta = document.createElement("small");
  meta.textContent = subtitle;

  li.append(heading, meta);
  return li;
}

function createTaskCard(task) {
  const card = document.createElement("article");
  card.className = "task-card";
  card.draggable = true;
  card.dataset.taskId = task.id;

  card.addEventListener("dragstart", () => {
    appState.draggingTaskId = task.id;
    card.classList.add("dragging");
  });

  card.addEventListener("dragend", () => {
    appState.draggingTaskId = null;
    card.classList.remove("dragging");
  });

  const top = document.createElement("div");
  top.className = "task-top";

  const title = document.createElement("div");
  title.className = "task-title";
  title.textContent = task.title;

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.className = "task-action";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => {
    openTaskModal({ task });
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "task-action delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => {
    deleteTask(task.id);
  });

  actions.append(editBtn, deleteBtn);
  top.append(title, actions);

  const desc = document.createElement("p");
  desc.className = "task-desc";
  desc.textContent = task.description || "No description";

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const status = document.createElement("span");
  status.textContent = STATUS_LABELS[task.status];
  const date = document.createElement("span");
  date.textContent = task.dueDate ? `Due: ${formatDate(task.dueDate)}` : "No date";
  meta.append(status, date);

  card.append(top, desc, meta);
  return card;
}

function deleteTask(taskId) {
  const board = getActiveBoard();
  if (!board) {
    return;
  }

  board.tasks = board.tasks.filter((task) => task.id !== taskId);
  persistBoards();
  renderBoardHeader();
  renderTasks();
  showToast("Task deleted.", "success");
}

function bindDragAndDrop() {
  document.querySelectorAll(".drop-zone").forEach((zone) => {
    zone.addEventListener("dragover", (event) => {
      event.preventDefault();
      zone.classList.add("drag-over");
    });

    zone.addEventListener("dragleave", () => {
      zone.classList.remove("drag-over");
    });

    zone.addEventListener("drop", () => {
      zone.classList.remove("drag-over");
      moveTaskToStatus(appState.draggingTaskId, zone.dataset.status);
    });
  });
}

function moveTaskToStatus(taskId, nextStatus) {
  if (!taskId || !nextStatus) {
    return;
  }

  const board = getActiveBoard();
  if (!board) {
    return;
  }

  const task = board.tasks.find((item) => item.id === taskId);
  if (!task || task.status === nextStatus) {
    return;
  }

  task.status = nextStatus;
  task.updatedAt = Date.now();
  persistBoards();
  renderTasks();
  showToast(`Task moved to ${STATUS_LABELS[nextStatus]}.`, "success");
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.session);
  window.location.href = "index.html";
}

function getUsers() {
  return readJson(STORAGE_KEYS.users, []);
}

function seedInitialData() {
  const hasSeeded = localStorage.getItem(STORAGE_KEYS.seeded) === "true";
  if (hasSeeded) {
    return;
  }

  const users = getUsers();
  const demoExists = users.some((user) => user.email === DEMO_USER.email);

  if (!demoExists) {
    users.push({
      id: crypto.randomUUID(),
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      password: DEMO_USER.password,
      createdAt: Date.now()
    });
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
  }

  const demoBoardsKey = getBoardsKeyByEmail(DEMO_USER.email);
  const existingBoards = readJson(demoBoardsKey, []);
  if (!existingBoards.length) {
    const starterBoards = createStarterBoards();
    localStorage.setItem(demoBoardsKey, JSON.stringify(starterBoards));
    localStorage.setItem(getCurrentBoardKeyByEmail(DEMO_USER.email), starterBoards[0].id);
  }

  localStorage.setItem(STORAGE_KEYS.seeded, "true");
}

function ensureUserHasStarterBoards(email) {
  const boardsKey = getBoardsKeyByEmail(email);
  const boards = readJson(boardsKey, []);
  if (boards.length > 0) {
    return;
  }

  const starterBoards = createStarterBoards();
  localStorage.setItem(boardsKey, JSON.stringify(starterBoards));
  localStorage.setItem(getCurrentBoardKeyByEmail(email), starterBoards[0].id);
}

function createStarterBoards() {
  const now = Date.now();

  const productBoardId = crypto.randomUUID();
  const marketingBoardId = crypto.randomUUID();

  return [
    {
      id: productBoardId,
      name: "Product Sprint",
      createdAt: now,
      tasks: [
        {
          id: crypto.randomUUID(),
          title: "Finalize onboarding flow",
          description: "Polish first-run experience with clear step-by-step highlights.",
          dueDate: getDateOffset(2),
          status: "todo",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto.randomUUID(),
          title: "Implement analytics events",
          description: "Track key events: signup, board create, task complete.",
          dueDate: getDateOffset(4),
          status: "inprogress",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto.randomUUID(),
          title: "Ship dashboard v1",
          description: "Release the glass-style dashboard and responsive views.",
          dueDate: getDateOffset(-1),
          status: "done",
          createdAt: now,
          updatedAt: now
        }
      ]
    },
    {
      id: marketingBoardId,
      name: "Launch Campaign",
      createdAt: now,
      tasks: [
        {
          id: crypto.randomUUID(),
          title: "Write product announcement",
          description: "Draft launch copy and value proposition for homepage.",
          dueDate: getDateOffset(3),
          status: "todo",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto.randomUUID(),
          title: "Design social visuals",
          description: "Create a 5-post launch carousel and visual brand kit.",
          dueDate: getDateOffset(1),
          status: "inprogress",
          createdAt: now,
          updatedAt: now
        },
        {
          id: crypto.randomUUID(),
          title: "Collect beta testimonials",
          description: "Gather 3 user quotes and add them to landing page.",
          dueDate: getDateOffset(-2),
          status: "done",
          createdAt: now,
          updatedAt: now
        }
      ]
    }
  ];
}

function getSession() {
  return readJson(STORAGE_KEYS.session, null);
}

function getBoards() {
  return readJson(getBoardsKey(), []);
}

function persistBoards() {
  localStorage.setItem(getBoardsKey(), JSON.stringify(appState.boards));
}

function getBoardsKey() {
  const email = appState.session?.email || getSession()?.email || "guest";
  return `pm_boards_${email}`;
}

function getBoardsKeyByEmail(email) {
  return `pm_boards_${email || "guest"}`;
}

function getCurrentBoardId() {
  return localStorage.getItem(getCurrentBoardKey()) || null;
}

function setCurrentBoardId(id) {
  if (!id) {
    localStorage.removeItem(getCurrentBoardKey());
    return;
  }
  localStorage.setItem(getCurrentBoardKey(), id);
}

function getCurrentBoardKey() {
  const email = appState.session?.email || getSession()?.email || "guest";
  return `pm_current_board_${email}`;
}

function getCurrentBoardKeyByEmail(email) {
  return `pm_current_board_${email || "guest"}`;
}

function getActiveBoard() {
  return appState.boards.find((board) => board.id === appState.activeBoardId) || null;
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}

function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) {
    return;
  }

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    setTimeout(() => toast.remove(), 240);
  }, 2200);
}

function showLoading(overlay, visible) {
  if (!overlay) {
    return;
  }
  overlay.classList.toggle("hidden", !visible);
  overlay.setAttribute("aria-hidden", visible ? "false" : "true");
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function getDateOffset(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_error) {
    return fallback;
  }
}
