// js/auth.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});
  const storage = modules.storage;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function emitAuthChanged() {
    window.dispatchEvent(new CustomEvent("tm:auth-changed"));
  }

  function logout() {
    storage.setCurrentUser(null);
    emitAuthChanged();
  }

  function renderAuth(container) {
    container.innerHTML = `
      <section class="auth-shell">
        <div class="auth-aside">
          <div>
            <h2>Удобный менеджер задач с аккаунтами, напоминаниями и адаптацией под телефон</h2>
 
            <div class="auth-features">
              <div class="auth-feature">
                <i class="fa-solid fa-user-lock"></i>
                <span>Регистрация, вход и редактирование профиля</span>
              </div>
              <div class="auth-feature">
                <i class="fa-solid fa-layer-group"></i>
                <span>Несколько разделов внутри SPA без перегруза интерфейса</span>
              </div>
              <div class="auth-feature">
                <i class="fa-solid fa-bell"></i>
                <span>Напоминания через Notification API и уведомления в интерфейсе</span>
              </div>
              <div class="auth-feature">
                <i class="fa-solid fa-box-archive"></i>
                <span>Архив выполненных задач и резервная копия данных</span>
              </div>
            </div>
          </div>

        </div>

        <div class="auth-card">
          <div class="tabs">
            <button class="tab-btn active" type="button" data-tab-btn="login">Вход</button>
            <button class="tab-btn" type="button" data-tab-btn="register">Регистрация</button>
          </div>

          <section class="form-block active" data-tab-panel="login">
            <h3>Вход в систему</h3>
            <p class="form-subtitle">Введите email и пароль существующего пользователя.</p>

            <form id="login-form" class="form-grid" novalidate>
              <label class="field">
                <span>Email</span>
                <input class="input" type="email" name="email" placeholder="you@example.com" required />
              </label>

              <label class="field">
                <span>Пароль</span>
                <input class="input" type="password" name="password" placeholder="Введите пароль" required />
              </label>

              <button class="btn btn--primary" type="submit">
                <i class="fa-solid fa-right-to-bracket"></i>
                Войти
              </button>

              <div id="login-message" class="form-message"></div>
            </form>
          </section>

          <section class="form-block" data-tab-panel="register">
            <h3>Создание аккаунта</h3>
            <p class="form-subtitle">После регистрации вход выполнится автоматически.</p>

            <form id="register-form" class="form-grid" novalidate>
              <label class="field">
                <span>Имя</span>
                <input class="input" type="text" name="name" placeholder="Ваше имя" required />
              </label>

              <label class="field">
                <span>Email</span>
                <input class="input" type="email" name="email" placeholder="you@example.com" required />
              </label>

              <label class="field">
                <span>Пароль</span>
                <input class="input" type="password" name="password" placeholder="Минимум 6 символов" required />
              </label>

              <label class="field">
                <span>Подтверждение пароля</span>
                <input class="input" type="password" name="confirmPassword" placeholder="Повторите пароль" required />
              </label>

              <button class="btn btn--primary" type="submit">
                <i class="fa-solid fa-user-plus"></i>
                Зарегистрироваться
              </button>

              <div id="register-message" class="form-message"></div>
            </form>
          </section>
        </div>
      </section>
    `;

    const tabButtons = [...container.querySelectorAll("[data-tab-btn]")];
    const tabPanels = [...container.querySelectorAll("[data-tab-panel]")];
    const loginForm = container.querySelector("#login-form");
    const registerForm = container.querySelector("#register-form");
    const loginMessage = container.querySelector("#login-message");
    const registerMessage = container.querySelector("#register-message");

    function setMessage(element, text, type = "error") {
      element.textContent = text;
      element.className = `form-message ${type}`;
    }

    function switchTab(tabName) {
      tabButtons.forEach((button) => {
        button.classList.toggle("active", button.dataset.tabBtn === tabName);
      });
      tabPanels.forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.tabPanel === tabName);
      });
    }

    tabButtons.forEach((button) => {
      button.addEventListener("click", () => switchTab(button.dataset.tabBtn));
    });

    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const formData = new FormData(loginForm);
      const email = storage.normalizeEmail(formData.get("email"));
      const password = String(formData.get("password") || "");

      if (!EMAIL_RE.test(email)) {
        setMessage(loginMessage, "Введите корректный email.");
        return;
      }

      const user = storage.findUserByEmail(email);

      if (!user) {
        setMessage(loginMessage, "Пользователь с таким email не найден.");
        return;
      }

      if (user.password !== password) {
        setMessage(loginMessage, "Неверный пароль.");
        return;
      }

      storage.setCurrentUser(user.email);
      storage.setCurrentView("overview");
      setMessage(loginMessage, "Вход выполнен успешно.", "success");
      emitAuthChanged();
    });

    registerForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const formData = new FormData(registerForm);
      const name = String(formData.get("name") || "").trim();
      const email = storage.normalizeEmail(formData.get("email"));
      const password = String(formData.get("password") || "");
      const confirmPassword = String(formData.get("confirmPassword") || "");

      if (!name) {
        setMessage(registerMessage, "Имя обязательно для заполнения.");
        return;
      }

      if (!EMAIL_RE.test(email)) {
        setMessage(registerMessage, "Введите корректный email.");
        return;
      }

      if (password.length < 6) {
        setMessage(registerMessage, "Пароль должен содержать минимум 6 символов.");
        return;
      }

      if (password !== confirmPassword) {
        setMessage(registerMessage, "Пароли не совпадают.");
        return;
      }

      try {
        const user = storage.createUser({ name, email, password });
        storage.setCurrentUser(user.email);
        storage.setCurrentView("overview");
        setMessage(registerMessage, "Аккаунт создан. Выполняется вход...", "success");
        emitAuthChanged();
      } catch (error) {
        setMessage(registerMessage, error.message || "Не удалось зарегистрироваться.");
      }
    });
  }

  modules.auth = {
    renderAuth,
    logout,
  };
})();