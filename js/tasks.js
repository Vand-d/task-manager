// js/tasks.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});
  const storage = modules.storage;

  const STATUS_OPTIONS = [
    { value: "new", label: "Новая" },
    { value: "inProgress", label: "В работе" },
    { value: "done", label: "Выполнена" },
  ];

  const CATEGORY_OPTIONS = [
    { value: "work", label: "Работа" },
    { value: "personal", label: "Личное" },
    { value: "study", label: "Учёба" },
  ];

  const PRIORITY_OPTIONS = [
    { value: "low", label: "Низкий" },
    { value: "medium", label: "Средний" },
    { value: "high", label: "Высокий" },
  ];

  const state = {
    filters: {
      search: "",
      status: "all",
      category: "all",
      priority: "all",
    },
    archiveFilters: {
      search: "",
      category: "all",
    },
    editingTaskId: null,
  };

  function escapeHtml(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getStatusLabel(value) {
    return STATUS_OPTIONS.find((item) => item.value === value)?.label || value;
  }

  function getCategoryLabel(value) {
    return CATEGORY_OPTIONS.find((item) => item.value === value)?.label || value;
  }

  function getPriorityLabel(value) {
    return PRIORITY_OPTIONS.find((item) => item.value === value)?.label || value;
  }

  function formatDateTime(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("ru-RU", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function formatDateOnly(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("ru-RU", {
      dateStyle: "medium",
    });
  }

  function toInputDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const offset = date.getTimezoneOffset();
    const local = new Date(date.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
  }

  function isOverdue(task) {
    if (!task.dueDate || task.status === "done") return false;
    const dueTime = new Date(task.dueDate).getTime();
    if (Number.isNaN(dueTime)) return false;
    return dueTime < Date.now();
  }

  function getAllTasks(userEmail) {
    return storage.getTasks(userEmail);
  }

  function getActiveTasks(userEmail) {
    return getAllTasks(userEmail).filter((task) => !task.archived);
  }

  function getArchivedTasks(userEmail) {
    return getAllTasks(userEmail).filter((task) => task.archived);
  }

  function getUpcomingReminders(userEmail) {
    return getActiveTasks(userEmail)
      .filter((task) => task.reminderAt && !task.reminderNotified)
      .sort((a, b) => new Date(a.reminderAt) - new Date(b.reminderAt))
      .slice(0, 5);
  }

  function getNearestDeadlines(userEmail) {
    return getActiveTasks(userEmail)
      .filter((task) => task.dueDate && task.status !== "done")
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);
  }

  function applyTaskFilters(tasks) {
    return tasks.filter((task) => {
      const searchMatch = task.title.toLowerCase().includes(state.filters.search.toLowerCase());
      const statusMatch = state.filters.status === "all" || task.status === state.filters.status;
      const categoryMatch = state.filters.category === "all" || task.category === state.filters.category;
      const priorityMatch = state.filters.priority === "all" || task.priority === state.filters.priority;
      return searchMatch && statusMatch && categoryMatch && priorityMatch;
    });
  }

  function applyArchiveFilters(tasks) {
    return tasks.filter((task) => {
      const searchMatch = task.title.toLowerCase().includes(state.archiveFilters.search.toLowerCase());
      const categoryMatch = state.archiveFilters.category === "all" || task.category === state.archiveFilters.category;
      return searchMatch && categoryMatch;
    });
  }

  function renderSimpleList(items, emptyText, formatter) {
    if (!items.length) {
      return `<div class="empty-state"><p>${emptyText}</p></div>`;
    }

    return `
      <ul class="simple-list">
        ${items.map(formatter).join("")}
      </ul>
    `;
  }

  function renderOverviewPage(container, user) {
    const activeTasks = getActiveTasks(user.email);
    const archivedTasks = getArchivedTasks(user.email);
    const doneTasks = activeTasks.filter((task) => task.status === "done");
    const inProgressTasks = activeTasks.filter((task) => task.status === "inProgress");
    const highPriorityTasks = activeTasks.filter((task) => task.priority === "high");
    const upcomingReminders = getUpcomingReminders(user.email);
    const nearestDeadlines = getNearestDeadlines(user.email);

    container.innerHTML = `
      <section class="dashboard-grid">
        <section class="panel">
          <div class="panel__header">
            <div>
              <h2>Главная</h2>
              <p>Краткая сводка по задачам и ближайшим событиям</p>
            </div>
          </div>

          <div class="metrics-grid">
            <article class="metric-card">
              <span>Активные задачи</span>
              <strong>${activeTasks.length}</strong>
            </article>
            <article class="metric-card">
              <span>Выполненные</span>
              <strong>${doneTasks.length}</strong>
            </article>
            <article class="metric-card">
              <span>В работе</span>
              <strong>${inProgressTasks.length}</strong>
            </article>
            <article class="metric-card">
              <span>Высокий приоритет</span>
              <strong>${highPriorityTasks.length}</strong>
            </article>
          </div>
        </section>

        <section class="dual-grid">
          <article class="info-card">
            <h3>Ближайшие напоминания</h3>
            <p>Показываются только активные задачи с установленным временем напоминания.</p>
            ${renderSimpleList(
              upcomingReminders,
              "Ближайших напоминаний пока нет.",
              (task) => `
                <li class="simple-item">
                  <div class="simple-item__top">
                    <strong>${escapeHtml(task.title)}</strong>
                    <span class="badge" data-priority="${escapeHtml(task.priority)}">${getPriorityLabel(task.priority)}</span>
                  </div>
                  <span>${formatDateTime(task.reminderAt)}</span>
                </li>
              `
            )}
          </article>

          <article class="info-card">
            <h3>Ближайшие дедлайны</h3>
            <p>Дополнительный функционал: отдельное поле срока выполнения задачи.</p>
            ${renderSimpleList(
              nearestDeadlines,
              "Нет задач с дедлайном.",
              (task) => `
                <li class="simple-item">
                  <div class="simple-item__top">
                    <strong>${escapeHtml(task.title)}</strong>
                    <span class="badge" data-status="${escapeHtml(task.status)}">${getStatusLabel(task.status)}</span>
                  </div>
                  <span>${formatDateOnly(task.dueDate)}</span>
                </li>
              `
            )}
          </article>
        </section>

        <section class="content-split">
          <article class="info-card">
            <h3>Что добавлено сверх базовых требований</h3>
            <ul class="simple-list">
              <li class="simple-item">Приоритет задачи: низкий, средний, высокий.</li>
              <li class="simple-item">Редактирование существующих задач без перезагрузки.</li>
              <li class="simple-item">Архивирование завершённых задач в отдельном разделе.</li>
              <li class="simple-item">Экспорт и импорт резервной копии пользователя.</li>
            </ul>
          </article>

          <article class="info-card">
            <h3>Структура интерфейса</h3>
            <ul class="simple-list">
              <li class="simple-item">Главная — только аналитика и ближайшие события.</li>
              <li class="simple-item">Задачи — создание, фильтры, редактирование и управление.</li>
              <li class="simple-item">Архив — отдельно для завершённых и убранных задач.</li>
              <li class="simple-item">Профиль — личные данные, уведомления и резервная копия.</li>
              <li class="simple-item">Сейчас в архиве: <strong>${archivedTasks.length}</strong> задач.</li>
            </ul>
          </article>
        </section>
      </section>
    `;
  }

  function renderTaskForm(task) {
    return `
      <form id="task-form" class="form-grid" novalidate>
        <label class="field">
          <span>Заголовок *</span>
          <input class="input" type="text" name="title" value="${escapeHtml(task?.title || "")}" placeholder="Например: Подготовить презентацию" required />
        </label>

        <label class="field">
          <span>Описание</span>
          <textarea class="textarea" name="description" placeholder="Краткое описание задачи">${escapeHtml(task?.description || "")}</textarea>
        </label>

        <div class="form-grid form-grid--three">
          <label class="field">
            <span>Статус</span>
            <select class="select" name="status">
              ${STATUS_OPTIONS.map(
                (item) => `<option value="${item.value}" ${task?.status === item.value ? "selected" : item.value === "new" && !task ? "selected" : ""}>${item.label}</option>`
              ).join("")}
            </select>
          </label>

          <label class="field">
            <span>Категория</span>
            <select class="select" name="category">
              ${CATEGORY_OPTIONS.map(
                (item) => `<option value="${item.value}" ${task?.category === item.value ? "selected" : item.value === "personal" && !task ? "selected" : ""}>${item.label}</option>`
              ).join("")}
            </select>
          </label>

          <label class="field">
            <span>Приоритет</span>
            <select class="select" name="priority">
              ${PRIORITY_OPTIONS.map(
                (item) => `<option value="${item.value}" ${task?.priority === item.value ? "selected" : item.value === "medium" && !task ? "selected" : ""}>${item.label}</option>`
              ).join("")}
            </select>
          </label>
        </div>

        <div class="form-grid form-grid--two">
          <label class="field">
            <span>Дедлайн</span>
            <input class="input" type="date" name="dueDate" value="${task?.dueDate ? escapeHtml(task.dueDate.slice(0, 10)) : ""}" />
          </label>

          <label class="field">
            <span>Напоминание</span>
            <input class="input" type="datetime-local" name="reminderAt" value="${escapeHtml(toInputDateTime(task?.reminderAt || ""))}" />
          </label>
        </div>

        <div class="form-actions">
          <button class="btn btn--primary" type="submit">
            <i class="fa-solid fa-floppy-disk"></i>
            ${task ? "Сохранить изменения" : "Создать задачу"}
          </button>
          ${task ? `
            <button id="cancel-edit-btn" class="btn btn--light" type="button">
              <i class="fa-solid fa-xmark"></i>
              Отмена
            </button>
          ` : ""}
        </div>

        <div id="task-form-message" class="form-message"></div>
      </form>
    `;
  }

  function renderTaskCard(task) {
    const reminderText = task.reminderAt
      ? task.reminderNotified
        ? `Напоминание уже сработало: ${formatDateTime(task.reminderAt)}`
        : `Напоминание: ${formatDateTime(task.reminderAt)}`
      : "Напоминание не установлено";

    return `
      <article class="task-card">
        <div class="task-card__head">
          <div>
            <h3 class="task-title">${escapeHtml(task.title)}</h3>
            ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
          </div>

          <div class="inline-actions">
            <button class="btn btn--light task-edit-btn" type="button" data-task-id="${task.id}">
              <i class="fa-solid fa-pen"></i>
              Редактировать
            </button>
            <button class="btn btn--success task-archive-btn" type="button" data-task-id="${task.id}">
              <i class="fa-solid fa-box-archive"></i>
              В архив
            </button>
            <button class="btn btn--danger task-delete-btn" type="button" data-task-id="${task.id}">
              <i class="fa-regular fa-trash-can"></i>
              Удалить
            </button>
          </div>
        </div>

        <div class="badge-row">
          <span class="badge" data-status="${escapeHtml(task.status)}">${getStatusLabel(task.status)}</span>
          <span class="badge" data-category="${escapeHtml(task.category)}">${getCategoryLabel(task.category)}</span>
          <span class="badge" data-priority="${escapeHtml(task.priority)}">${getPriorityLabel(task.priority)}</span>
          ${isOverdue(task) ? `<span class="badge" data-priority="high">Просрочена</span>` : ""}
        </div>

        <div class="task-meta">
          <span><strong>Создана:</strong> ${formatDateTime(task.createdAt)}</span>
          <span><strong>Дедлайн:</strong> ${formatDateOnly(task.dueDate)}</span>
          <span><strong>${reminderText}</strong></span>
        </div>

        <div class="task-controls">
          <label class="field status-inline">
            <span>Изменить статус</span>
            <select class="select task-status-select" data-task-id="${task.id}">
              ${STATUS_OPTIONS.map(
                (item) => `<option value="${item.value}" ${task.status === item.value ? "selected" : ""}>${item.label}</option>`
              ).join("")}
            </select>
          </label>
        </div>
      </article>
    `;
  }

  function renderTasksPage(container, user) {
    const tasks = getActiveTasks(user.email);
    const editingTask = state.editingTaskId
      ? tasks.find((task) => task.id === state.editingTaskId) || null
      : null;
    const filteredTasks = applyTaskFilters(tasks);

    container.innerHTML = `
      <section class="tasks-page">
        <section class="panel">
          <div class="panel__header">
            <div>
              <h2>${editingTask ? "Редактирование задачи" : "Новая задача"}</h2>
              <p>Создание и редактирование задач вынесено в отдельный раздел.</p>
            </div>
          </div>

          ${renderTaskForm(editingTask)}
        </section>

        <section class="panel">
          <div class="panel__header">
            <div>
              <h2>Задачи</h2>
              <p>Поиск, фильтрация и управление активными задачами</p>
            </div>
          </div>

          <div class="filter-grid">
            <label class="field">
              <span>Поиск</span>
              <input id="task-search-filter" class="input" type="search" placeholder="Поиск по заголовку" value="${escapeHtml(state.filters.search)}" />
            </label>

            <label class="field">
              <span>Статус</span>
              <select id="task-status-filter" class="select">
                <option value="all" ${state.filters.status === "all" ? "selected" : ""}>Все</option>
                ${STATUS_OPTIONS.map(
                  (item) => `<option value="${item.value}" ${state.filters.status === item.value ? "selected" : ""}>${item.label}</option>`
                ).join("")}
              </select>
            </label>

            <label class="field">
              <span>Категория</span>
              <select id="task-category-filter" class="select">
                <option value="all" ${state.filters.category === "all" ? "selected" : ""}>Все</option>
                ${CATEGORY_OPTIONS.map(
                  (item) => `<option value="${item.value}" ${state.filters.category === item.value ? "selected" : ""}>${item.label}</option>`
                ).join("")}
              </select>
            </label>

            <label class="field">
              <span>Приоритет</span>
              <select id="task-priority-filter" class="select">
                <option value="all" ${state.filters.priority === "all" ? "selected" : ""}>Все</option>
                ${PRIORITY_OPTIONS.map(
                  (item) => `<option value="${item.value}" ${state.filters.priority === item.value ? "selected" : ""}>${item.label}</option>`
                ).join("")}
              </select>
            </label>
          </div>

          <div class="task-list">
            ${filteredTasks.length ? filteredTasks.map(renderTaskCard).join("") : `<div class="empty-state"><p>По выбранным фильтрам задачи не найдены.</p></div>`}
          </div>
        </section>
      </section>
    `;

    const form = container.querySelector("#task-form");
    const message = container.querySelector("#task-form-message");
    const cancelEditBtn = container.querySelector("#cancel-edit-btn");
    const searchInput = container.querySelector("#task-search-filter");
    const statusFilter = container.querySelector("#task-status-filter");
    const categoryFilter = container.querySelector("#task-category-filter");
    const priorityFilter = container.querySelector("#task-priority-filter");

    function setMessage(text, type = "error") {
      message.textContent = text;
      message.className = `form-message ${type}`;
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const formData = new FormData(form);
      const title = String(formData.get("title") || "").trim();
      const description = String(formData.get("description") || "").trim();
      const status = String(formData.get("status") || "new");
      const category = String(formData.get("category") || "personal");
      const priority = String(formData.get("priority") || "medium");
      const dueDate = String(formData.get("dueDate") || "").trim();
      const reminderAt = String(formData.get("reminderAt") || "").trim();

      if (!title) {
        setMessage("Заголовок обязателен.");
        return;
      }

      if (state.editingTaskId) {
        const currentTask = getAllTasks(user.email).find((task) => task.id === state.editingTaskId);
        storage.updateTask(user.email, state.editingTaskId, {
          title,
          description,
          status,
          category,
          priority,
          dueDate: dueDate ? new Date(dueDate).toISOString() : "",
          reminderAt: reminderAt ? new Date(reminderAt).toISOString() : "",
          reminderNotified: currentTask?.reminderAt !== (reminderAt ? new Date(reminderAt).toISOString() : "") ? false : currentTask?.reminderNotified,
        });
        state.editingTaskId = null;
        setMessage("Задача обновлена.", "success");
      } else {
        storage.addTask(user.email, {
          id: storage.generateId(),
          title,
          description,
          status,
          category,
          priority,
          createdAt: new Date().toISOString(),
          dueDate: dueDate ? new Date(dueDate).toISOString() : "",
          reminderAt: reminderAt ? new Date(reminderAt).toISOString() : "",
          reminderNotified: false,
          archived: false,
        });
        form.reset();
        setMessage("Задача создана.", "success");
      }

      window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
    });

    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", () => {
        state.editingTaskId = null;
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    }

    searchInput.addEventListener("input", () => {
      state.filters.search = searchInput.value.trim();
      renderTasksPage(container, storage.getCurrentUser());
    });

    statusFilter.addEventListener("change", () => {
      state.filters.status = statusFilter.value;
      renderTasksPage(container, storage.getCurrentUser());
    });

    categoryFilter.addEventListener("change", () => {
      state.filters.category = categoryFilter.value;
      renderTasksPage(container, storage.getCurrentUser());
    });

    priorityFilter.addEventListener("change", () => {
      state.filters.priority = priorityFilter.value;
      renderTasksPage(container, storage.getCurrentUser());
    });

    container.querySelectorAll(".task-edit-btn").forEach((button) => {
      button.addEventListener("click", () => {
        state.editingTaskId = button.dataset.taskId;
        renderTasksPage(container, storage.getCurrentUser());
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    container.querySelectorAll(".task-delete-btn").forEach((button) => {
      button.addEventListener("click", () => {
        storage.deleteTask(user.email, button.dataset.taskId);
        if (state.editingTaskId === button.dataset.taskId) {
          state.editingTaskId = null;
        }
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    });

    container.querySelectorAll(".task-archive-btn").forEach((button) => {
      button.addEventListener("click", () => {
        storage.updateTask(user.email, button.dataset.taskId, { archived: true });
        if (state.editingTaskId === button.dataset.taskId) {
          state.editingTaskId = null;
        }
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    });

    container.querySelectorAll(".task-status-select").forEach((select) => {
      select.addEventListener("change", () => {
        storage.updateTask(user.email, select.dataset.taskId, { status: select.value });
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    });
  }

  function renderArchiveCard(task) {
    return `
      <article class="archive-card">
        <div class="archive-card__head">
          <div>
            <h3 class="archive-title">${escapeHtml(task.title)}</h3>
            ${task.description ? `<p class="archive-description">${escapeHtml(task.description)}</p>` : ""}
          </div>

          <div class="inline-actions">
            <button class="btn btn--light archive-restore-btn" type="button" data-task-id="${task.id}">
              <i class="fa-solid fa-rotate-left"></i>
              Восстановить
            </button>
            <button class="btn btn--danger archive-delete-btn" type="button" data-task-id="${task.id}">
              <i class="fa-regular fa-trash-can"></i>
              Удалить
            </button>
          </div>
        </div>

        <div class="badge-row">
          <span class="badge" data-status="${escapeHtml(task.status)}">${getStatusLabel(task.status)}</span>
          <span class="badge" data-category="${escapeHtml(task.category)}">${getCategoryLabel(task.category)}</span>
          <span class="badge" data-priority="${escapeHtml(task.priority)}">${getPriorityLabel(task.priority)}</span>
        </div>

        <div class="archive-meta">
          <span><strong>Создана:</strong> ${formatDateTime(task.createdAt)}</span>
          <span><strong>Дедлайн:</strong> ${formatDateOnly(task.dueDate)}</span>
        </div>
      </article>
    `;
  }

  function renderArchivePage(container, user) {
    const archivedTasks = applyArchiveFilters(getArchivedTasks(user.email));

    container.innerHTML = `
      <section class="dashboard-grid">
        <section class="panel">
          <div class="panel__header">
            <div>
              <h2>Архив задач</h2>
              <p>Отдельный раздел для завершённых или скрытых задач</p>
            </div>
          </div>

          <div class="filter-grid" style="grid-template-columns: 1.5fr 1fr;">
            <label class="field">
              <span>Поиск по архиву</span>
              <input id="archive-search-filter" class="input" type="search" placeholder="Найти задачу" value="${escapeHtml(state.archiveFilters.search)}" />
            </label>

            <label class="field">
              <span>Категория</span>
              <select id="archive-category-filter" class="select">
                <option value="all" ${state.archiveFilters.category === "all" ? "selected" : ""}>Все</option>
                ${CATEGORY_OPTIONS.map(
                  (item) => `<option value="${item.value}" ${state.archiveFilters.category === item.value ? "selected" : ""}>${item.label}</option>`
                ).join("")}
              </select>
            </label>
          </div>

          <div class="archive-list">
            ${archivedTasks.length ? archivedTasks.map(renderArchiveCard).join("") : `<div class="empty-state"><p>Архив пуст.</p></div>`}
          </div>
        </section>
      </section>
    `;

    const searchInput = container.querySelector("#archive-search-filter");
    const categoryFilter = container.querySelector("#archive-category-filter");

    searchInput.addEventListener("input", () => {
      state.archiveFilters.search = searchInput.value.trim();
      renderArchivePage(container, storage.getCurrentUser());
    });

    categoryFilter.addEventListener("change", () => {
      state.archiveFilters.category = categoryFilter.value;
      renderArchivePage(container, storage.getCurrentUser());
    });

    container.querySelectorAll(".archive-restore-btn").forEach((button) => {
      button.addEventListener("click", () => {
        storage.updateTask(user.email, button.dataset.taskId, { archived: false });
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    });

    container.querySelectorAll(".archive-delete-btn").forEach((button) => {
      button.addEventListener("click", () => {
        storage.deleteTask(user.email, button.dataset.taskId);
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      });
    });
  }

  modules.tasks = {
    STATUS_OPTIONS,
    CATEGORY_OPTIONS,
    PRIORITY_OPTIONS,
    renderOverviewPage,
    renderTasksPage,
    renderArchivePage,
  };
})();