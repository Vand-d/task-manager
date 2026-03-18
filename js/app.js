// js/app.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});
  const storage = modules.storage;
  const auth = modules.auth;
  const tasks = modules.tasks;
  const profile = modules.profile;
  const reminders = modules.reminders;

  const NAV_ITEMS = [
    { id: "overview", label: "Главная", icon: "fa-house" },
    { id: "tasks", label: "Задачи", icon: "fa-list-check" },
    { id: "archive", label: "Архив", icon: "fa-box-archive" },
    { id: "profile", label: "Профиль", icon: "fa-user" },
  ];

  function renderTopbarUser(user) {
    const topbarUser = document.getElementById("topbar-user");

    if (!user) {
      topbarUser.classList.add("hidden");
      topbarUser.innerHTML = "";
      return;
    }

    topbarUser.classList.remove("hidden");
    topbarUser.innerHTML = `
      <div class="topbar-user__avatar">
        ${user.avatar ? `<img src="${user.avatar}" alt="Аватар пользователя" />` : profile.getInitials(user.name)}
      </div>
      <div class="topbar-user__meta">
        <strong>${user.name}</strong>
        <span>${user.email}</span>
      </div>
    `;
  }

  function renderNavigation(currentView) {
    const nav = document.getElementById("app-nav");
    const currentUser = storage.getCurrentUser();

    if (!currentUser) {
      nav.classList.add("hidden");
      nav.innerHTML = "";
      return;
    }

    nav.classList.remove("hidden");
    nav.innerHTML = NAV_ITEMS.map(
      (item) => `
        <button class="nav-btn ${item.id === currentView ? "active" : ""}" type="button" data-view="${item.id}">
          <i class="fa-solid ${item.icon}"></i>
          <span>${item.label}</span>
        </button>
      `
    ).join("");
  }

  function renderCurrentView(root, user) {
    const currentView = storage.getCurrentView();

    if (currentView === "tasks") {
      tasks.renderTasksPage(root, user);
      return;
    }

    if (currentView === "archive") {
      tasks.renderArchivePage(root, user);
      return;
    }

    if (currentView === "profile") {
      profile.renderProfilePage(root, user);
      return;
    }

    tasks.renderOverviewPage(root, user);
  }

  function renderApp() {
    const appRoot = document.getElementById("app-root");
    const logoutBtn = document.getElementById("logout-btn");
    const currentUser = storage.getCurrentUser();

    renderTopbarUser(currentUser);
    renderNavigation(storage.getCurrentView());

    if (!currentUser) {
      appRoot.innerHTML = `<div id="auth-view"></div>`;
      logoutBtn.classList.add("hidden");
      reminders.stop();
      auth.renderAuth(document.getElementById("auth-view"));
      return;
    }

    logoutBtn.classList.remove("hidden");
    appRoot.innerHTML = `<div id="view-root"></div>`;
    renderCurrentView(document.getElementById("view-root"), currentUser);
    reminders.start();
  }

  function bindGlobalEvents() {
    document.getElementById("logout-btn").addEventListener("click", () => {
      auth.logout();
    });

    document.getElementById("app-nav").addEventListener("click", (event) => {
      const button = event.target.closest("[data-view]");
      if (!button) return;
      storage.setCurrentView(button.dataset.view);
      renderApp();
    });

    window.addEventListener("tm:auth-changed", () => {
      if (!storage.getCurrentUser()) {
        storage.setCurrentView("overview");
      }
      renderApp();
    });

    window.addEventListener("tm:profile-changed", renderApp);
    window.addEventListener("tm:tasks-changed", renderApp);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        reminders.checkReminders();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindGlobalEvents();
    renderApp();
  });

  modules.app = {
    renderApp,
  };
})();