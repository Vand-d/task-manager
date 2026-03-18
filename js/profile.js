// js/profile.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});
  const storage = modules.storage;
  const reminders = modules.reminders;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function getInitials(name = "") {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "U";
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
      reader.readAsDataURL(file);
    });
  }

  function getNotificationText(permission) {
    if (permission === "granted") return "Браузерные уведомления разрешены.";
    if (permission === "denied") return "Уведомления запрещены. Будут использоваться сообщения внутри интерфейса.";
    if (permission === "default") return "Разрешение ещё не запрошено. Его можно включить кнопкой ниже.";
    return "Notification API не поддерживается этим браузером.";
  }

  function downloadBackup(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function renderProfilePage(container, user) {
    const tasks = storage.getTasks(user.email);
    const activeTasks = tasks.filter((task) => !task.archived).length;
    const archivedTasks = tasks.filter((task) => task.archived).length;
    const highPriority = tasks.filter((task) => task.priority === "high" && !task.archived).length;
    const permission = reminders.getPermissionState();

    container.innerHTML = `
      <section class="profile-layout">
        <aside class="panel profile-card">
          <div class="panel__header">
            <div>
              <h2>Профиль</h2>
              <p>Данные текущего пользователя</p>
            </div>
          </div>

          <div class="profile-head">
            <div class="avatar">
              ${user.avatar ? `<img src="${user.avatar}" alt="Аватар пользователя" />` : getInitials(user.name)}
            </div>
            <div>
              <h3>${user.name}</h3>
              <p>${user.email}</p>
              <p>Почта для уведомлений: ${user.notificationEmail || user.email}</p>
            </div>
          </div>

          <div class="profile-mini-stats">
            <div class="metric-mini">
              <span>Активные задачи</span>
              <strong>${activeTasks}</strong>
            </div>
            <div class="metric-mini">
              <span>Архив</span>
              <strong>${archivedTasks}</strong>
            </div>
            <div class="metric-mini">
              <span>Высокий приоритет</span>
              <strong>${highPriority}</strong>
            </div>
            <div class="metric-mini">
              <span>Всего задач</span>
              <strong>${tasks.length}</strong>
            </div>
          </div>

          <div class="notification-box">
            <div>
              <strong>Уведомления</strong>
              <div class="muted-note">${getNotificationText(permission)}</div>
            </div>
            ${permission !== "granted" && permission !== "unsupported" ? `
              <button id="request-notification-btn" type="button" class="btn btn--light">
                <i class="fa-regular fa-bell"></i>
                Разрешить уведомления
              </button>
            ` : ""}
          </div>
        </aside>

        <section class="dashboard-grid">
          <section class="panel">
            <div class="panel__header">
              <div>
                <h2>Редактирование профиля</h2>
                <p>Изменяйте имя, email, пароль и аватар пользователя</p>
              </div>
            </div>

            <form id="profile-form" class="form-grid" novalidate>
              <div class="form-grid form-grid--two">
                <label class="field">
                  <span>Имя</span>
                  <input class="input" type="text" name="name" value="${user.name}" required />
                </label>

                <label class="field">
                  <span>Email</span>
                  <input class="input" type="email" name="email" value="${user.email}" required />
                </label>
              </div>

              <label class="field">
                <span>Почта для уведомлений</span>
                <input class="input" type="email" name="notificationEmail" value="${user.notificationEmail || user.email}" required />
              </label>

              <label class="field">
                <span>Аватар</span>
                <input class="input" type="file" name="avatar" accept="image/*" />
                <small class="file-note">Изображение будет сохранено в localStorage в формате DataURL.</small>
              </label>

              <div class="form-grid form-grid--two">
                <label class="field">
                  <span>Новый пароль</span>
                  <input class="input" type="password" name="newPassword" placeholder="Оставьте пустым, если менять не нужно" />
                </label>

                <label class="field">
                  <span>Подтверждение нового пароля</span>
                  <input class="input" type="password" name="confirmPassword" placeholder="Повторите новый пароль" />
                </label>
              </div>

              <button class="btn btn--primary" type="submit">
                <i class="fa-solid fa-floppy-disk"></i>
                Сохранить профиль
              </button>

              <div id="profile-message" class="form-message"></div>
            </form>
          </section>

          <section class="panel">
            <div class="panel__header">
              <div>
                <h2>Резервная копия</h2>
                <p>Дополнительный функционал: экспорт и импорт задач пользователя</p>
              </div>
            </div>

            <div class="backup-box">
              <div>
                <strong>Экспорт данных</strong>
                <p class="muted-note">Скачивает JSON-файл с вашим профилем и задачами.</p>
              </div>
              <button id="export-backup-btn" type="button" class="btn btn--secondary">
                <i class="fa-solid fa-download"></i>
                Экспортировать JSON
              </button>
            </div>

            <div class="backup-box" style="margin-top: 14px;">
              <div>
                <strong>Импорт задач</strong>
                <p class="muted-note">Загружает задачи из JSON-файла. Профиль не перезаписывается полностью.</p>
              </div>
              <input id="backup-file-input" class="input" type="file" accept="application/json" />
              <button id="import-backup-btn" type="button" class="btn btn--light">
                <i class="fa-solid fa-upload"></i>
                Импортировать задачи
              </button>
              <div id="backup-message" class="form-message"></div>
            </div>
          </section>
        </section>
      </section>
    `;

    const profileForm = container.querySelector("#profile-form");
    const profileMessage = container.querySelector("#profile-message");
    const requestNotificationBtn = container.querySelector("#request-notification-btn");
    const exportBtn = container.querySelector("#export-backup-btn");
    const importBtn = container.querySelector("#import-backup-btn");
    const backupFileInput = container.querySelector("#backup-file-input");
    const backupMessage = container.querySelector("#backup-message");

    function setProfileMessage(text, type = "error") {
      profileMessage.textContent = text;
      profileMessage.className = `form-message ${type}`;
    }

    function setBackupMessage(text, type = "error") {
      backupMessage.textContent = text;
      backupMessage.className = `form-message ${type}`;
    }

    if (requestNotificationBtn) {
      requestNotificationBtn.addEventListener("click", async () => {
        const result = await reminders.requestPermission();

        if (result === "granted") {
          setProfileMessage("Разрешение на уведомления выдано.", "success");
        } else if (result === "denied") {
          setProfileMessage("Уведомления запрещены. Будут использоваться сообщения внутри интерфейса.");
        } else {
          setProfileMessage("Браузер не поддерживает системные уведомления.");
        }

        window.dispatchEvent(new CustomEvent("tm:profile-changed"));
      });
    }

    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(profileForm);
      const name = String(formData.get("name") || "").trim();
      const email = storage.normalizeEmail(formData.get("email"));
      const notificationEmail = storage.normalizeEmail(formData.get("notificationEmail"));
      const newPassword = String(formData.get("newPassword") || "");
      const confirmPassword = String(formData.get("confirmPassword") || "");
      const avatarFile = formData.get("avatar");

      if (!name) {
        setProfileMessage("Имя не должно быть пустым.");
        return;
      }

      if (!EMAIL_RE.test(email)) {
        setProfileMessage("Введите корректный email.");
        return;
      }

      if (!EMAIL_RE.test(notificationEmail)) {
        setProfileMessage("Введите корректную почту для уведомлений.");
        return;
      }

      if (newPassword && newPassword.length < 6) {
        setProfileMessage("Новый пароль должен содержать минимум 6 символов.");
        return;
      }

      if (newPassword !== confirmPassword) {
        setProfileMessage("Новые пароли не совпадают.");
        return;
      }

      try {
        let nextAvatar = user.avatar;

        if (avatarFile instanceof File && avatarFile.size > 0) {
          nextAvatar = await readFileAsDataURL(avatarFile);
        }

        const patch = {
          name,
          email,
          notificationEmail,
          avatar: nextAvatar,
        };

        if (newPassword) {
          patch.password = newPassword;
        }

        storage.updateUser(user.email, patch);
        setProfileMessage("Профиль успешно обновлён.", "success");
        window.dispatchEvent(new CustomEvent("tm:profile-changed"));
      } catch (error) {
        setProfileMessage(error.message || "Не удалось сохранить профиль.");
      }
    });

    exportBtn.addEventListener("click", () => {
      const backup = {
        exportedAt: new Date().toISOString(),
        user: {
          name: user.name,
          email: user.email,
          notificationEmail: user.notificationEmail,
          avatar: user.avatar,
        },
        tasks: storage.getTasks(user.email),
      };

      downloadBackup(backup, `task-manager-backup-${user.email}.json`);
    });

    importBtn.addEventListener("click", async () => {
      const file = backupFileInput.files?.[0];

      if (!file) {
        setBackupMessage("Сначала выберите JSON-файл.");
        return;
      }

      try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data || !Array.isArray(data.tasks)) {
          throw new Error("Некорректная структура файла резервной копии.");
        }

        const sanitizedTasks = data.tasks.map((task) => ({
          id: task.id || storage.generateId(),
          title: String(task.title || "Без названия"),
          description: String(task.description || ""),
          status: task.status || "new",
          category: task.category || "personal",
          priority: task.priority || "medium",
          createdAt: task.createdAt || new Date().toISOString(),
          dueDate: task.dueDate || "",
          reminderAt: task.reminderAt || "",
          reminderNotified: Boolean(task.reminderNotified),
          archived: Boolean(task.archived),
        }));

        storage.saveTasks(user.email, sanitizedTasks);
        setBackupMessage("Задачи успешно импортированы.", "success");
        window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
      } catch (error) {
        setBackupMessage(error.message || "Не удалось импортировать данные.");
      }
    });
  }

  modules.profile = {
    renderProfilePage,
    getInitials,
  };
})();