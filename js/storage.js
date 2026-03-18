// js/storage.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});

  const STORAGE_KEYS = {
    users: "users",
    currentUser: "currentUser",
    currentView: "currentView",
  };

  function safeParse(value, fallback) {
    try {
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  }

  function normalizeEmail(email = "") {
    return String(email).trim().toLowerCase();
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  function getUsers() {
    return safeParse(localStorage.getItem(STORAGE_KEYS.users), []);
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
  }

  function findUserByEmail(email) {
    const normalized = normalizeEmail(email);
    return getUsers().find((user) => user.email === normalized) || null;
  }

  function createUser({ name, email, password }) {
    const users = getUsers();
    const normalizedEmail = normalizeEmail(email);

    if (users.some((user) => user.email === normalizedEmail)) {
      throw new Error("Пользователь с таким email уже существует.");
    }

    const newUser = {
      id: generateId(),
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      avatar: "",
      notificationEmail: normalizedEmail,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    saveUsers(users);

    return newUser;
  }

  function setCurrentUser(email) {
    if (!email) {
      localStorage.removeItem(STORAGE_KEYS.currentUser);
      return;
    }
    localStorage.setItem(STORAGE_KEYS.currentUser, normalizeEmail(email));
  }

  function getCurrentUserEmail() {
    return localStorage.getItem(STORAGE_KEYS.currentUser) || "";
  }

  function getCurrentUser() {
    const email = getCurrentUserEmail();
    if (!email) return null;
    return findUserByEmail(email);
  }

  function migrateTasksToNewEmail(oldEmail, newEmail) {
    const oldKey = `tasks_${oldEmail}`;
    const newKey = `tasks_${newEmail}`;

    const tasks = safeParse(localStorage.getItem(oldKey), []);
    localStorage.setItem(newKey, JSON.stringify(tasks));

    if (oldKey !== newKey) {
      localStorage.removeItem(oldKey);
    }
  }

  function updateUser(oldEmail, patch) {
    const users = getUsers();
    const oldNormalized = normalizeEmail(oldEmail);
    const index = users.findIndex((user) => user.email === oldNormalized);

    if (index === -1) {
      throw new Error("Пользователь не найден.");
    }

    const current = users[index];
    const nextEmail = patch.email ? normalizeEmail(patch.email) : current.email;

    const duplicate = users.some(
      (user, userIndex) => user.email === nextEmail && userIndex !== index
    );

    if (duplicate) {
      throw new Error("Этот email уже используется другим пользователем.");
    }

    const updatedUser = {
      ...current,
      ...patch,
      name: patch.name !== undefined ? String(patch.name).trim() : current.name,
      email: nextEmail,
      notificationEmail:
        patch.notificationEmail !== undefined
          ? normalizeEmail(patch.notificationEmail)
          : current.notificationEmail,
    };

    users[index] = updatedUser;
    saveUsers(users);

    if (oldNormalized !== nextEmail) {
      migrateTasksToNewEmail(oldNormalized, nextEmail);
      if (getCurrentUserEmail() === oldNormalized) {
        setCurrentUser(nextEmail);
      }
    }

    return updatedUser;
  }

  function getTasks(email) {
    if (!email) return [];
    return safeParse(localStorage.getItem(`tasks_${normalizeEmail(email)}`), []);
  }

  function saveTasks(email, tasks) {
    localStorage.setItem(`tasks_${normalizeEmail(email)}`, JSON.stringify(tasks));
  }

  function addTask(email, task) {
    const tasks = getTasks(email);
    tasks.unshift(task);
    saveTasks(email, tasks);
    return task;
  }

  function updateTask(email, taskId, patch) {
    const tasks = getTasks(email);
    const updated = tasks.map((task) =>
      task.id === taskId ? { ...task, ...patch } : task
    );
    saveTasks(email, updated);
    return updated;
  }

  function deleteTask(email, taskId) {
    const tasks = getTasks(email);
    const filtered = tasks.filter((task) => task.id !== taskId);
    saveTasks(email, filtered);
    return filtered;
  }

  function getCurrentView() {
    return localStorage.getItem(STORAGE_KEYS.currentView) || "overview";
  }

  function setCurrentView(viewName) {
    localStorage.setItem(STORAGE_KEYS.currentView, viewName);
  }

  modules.storage = {
    STORAGE_KEYS,
    safeParse,
    normalizeEmail,
    generateId,
    getUsers,
    saveUsers,
    findUserByEmail,
    createUser,
    setCurrentUser,
    getCurrentUserEmail,
    getCurrentUser,
    updateUser,
    getTasks,
    saveTasks,
    addTask,
    updateTask,
    deleteTask,
    getCurrentView,
    setCurrentView,
  };
})();