// js/reminders.js
(() => {
  const modules = (window.TaskManagerModules = window.TaskManagerModules || {});
  const storage = modules.storage;

  let intervalId = null;

  function getPermissionState() {
    if (!("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  }

  async function requestPermission() {
    if (!("Notification" in window)) {
      return "unsupported";
    }

    try {
      return await Notification.requestPermission();
    } catch {
      return "denied";
    }
  }

  function showToast(title, message) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<strong>${title}</strong><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 7000);
  }

  function notifyTask(task) {
    const title = `Напоминание: ${task.title}`;
    const message = "Настало время проверить эту задачу.";

    if ("Notification" in window && Notification.permission === "granted") {
      const notification = new Notification(title, { body: message });
      notification.onclick = () => window.focus();
      return;
    }

    showToast(title, message);
  }

  function checkReminders() {
    const user = storage.getCurrentUser();
    if (!user) return;

    const tasks = storage.getTasks(user.email);
    let hasChanges = false;
    const now = Date.now();

    tasks.forEach((task) => {
      if (!task.reminderAt || task.reminderNotified || task.archived) return;

      const reminderTime = new Date(task.reminderAt).getTime();
      if (Number.isNaN(reminderTime)) return;

      if (reminderTime <= now) {
        notifyTask(task);
        task.reminderNotified = true;
        hasChanges = true;
      }
    });

    if (hasChanges) {
      storage.saveTasks(user.email, tasks);
      window.dispatchEvent(new CustomEvent("tm:tasks-changed"));
    }
  }

  function start() {
    if (intervalId) {
      clearInterval(intervalId);
    }

    checkReminders();
    intervalId = setInterval(checkReminders, 30000);
  }

  function stop() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  modules.reminders = {
    start,
    stop,
    checkReminders,
    requestPermission,
    getPermissionState,
    showToast,
  };
})();