// ==========================================
// System Notification Manager
// ==========================================

let notificationAlerts = [];
let notificationFetching = false;
let notificationInitialized = false;

const NOTIFICATION_REFRESH_INTERVAL = 10000;
const NOTIFICATION_STORAGE_KEY = "systemHealthMonitorReadAlerts";

let readAlertIds = new Set();

function loadReadAlertIds() {
  try {
    const stored = JSON.parse(
      localStorage.getItem(NOTIFICATION_STORAGE_KEY) || "[]",
    );

    readAlertIds = new Set(stored.map(Number).filter(Number.isFinite));
  } catch (error) {
    console.error("Failed to load notification read state:", error);
    readAlertIds = new Set();
  }
}

function saveReadAlertIds() {
  localStorage.setItem(
    NOTIFICATION_STORAGE_KEY,
    JSON.stringify([...readAlertIds]),
  );
}

async function fetchNotifications() {
  if (notificationFetching) return;

  notificationFetching = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/alerts?limit=100`);

    if (!response.ok) {
      throw new Error("Failed to retrieve notifications.");
    }

    const data = await response.json();

    notificationAlerts = data.alerts || [];

    updateNotificationCounter();
    renderNotifications();
  } catch (error) {
    console.error("[Notifications] Fetch error:", error);
  } finally {
    notificationFetching = false;
  }
}

function updateNotificationCounter() {
  const unreadCount = notificationAlerts.filter((alert) => {
    return alert.status !== "resolved" && !readAlertIds.has(Number(alert.id));
  }).length;

  const counter = document.getElementById("notification-count");

  if (!counter) return;

  counter.textContent = unreadCount > 99 ? "99+" : unreadCount;
  counter.hidden = unreadCount === 0;
}

function renderNotifications() {
  const list = document.getElementById("notification-list");

  if (!list) return;

  if (!notificationAlerts.length) {
    list.innerHTML = `
            <div class="notification-empty">
                No notifications available.
            </div>
        `;
    return;
  }

  list.innerHTML = notificationAlerts
    .map((alert) => {
      const isUnread =
        alert.status !== "resolved" && !readAlertIds.has(Number(alert.id));

      return `
                <div
                    class="notification-item ${isUnread ? "unread" : ""}"
                    data-notification-id="${Number(alert.id)}">

                    <div class="notification-item-title">
                        ${escapeHtml(alert.title)}
                    </div>

                    <div class="notification-item-message">
                        ${escapeHtml(alert.message)}
                    </div>

                    <div class="notification-item-time">
                        ${escapeHtml(alert.severity.toUpperCase())}
                        · ${escapeHtml(formatAlertTimestamp(alert.timestamp))}
                    </div>

                </div>
            `;
    })
    .join("");
}

function markNotificationAsRead(alertId) {
  readAlertIds.add(Number(alertId));

  saveReadAlertIds();
  updateNotificationCounter();
  renderNotifications();
}

function markAllNotificationsAsRead() {
  notificationAlerts.forEach((alert) => {
    if (alert.status !== "resolved") {
      readAlertIds.add(Number(alert.id));
    }
  });

  saveReadAlertIds();
  updateNotificationCounter();
  renderNotifications();
}

function initializeNotifications() {
  if (notificationInitialized) return;

  notificationInitialized = true;

  loadReadAlertIds();

  const bell = document.getElementById("notification-bell");
  const dropdown = document.getElementById("notification-dropdown");
  const markAllButton = document.getElementById("notification-mark-all");
  const notificationList = document.getElementById("notification-list");

  if (!bell || !dropdown || !markAllButton || !notificationList) {
    console.error("Notification interface elements are missing.");
    return;
  }

  bell.addEventListener("click", () => {
    dropdown.hidden = !dropdown.hidden;

    if (!dropdown.hidden) {
      fetchNotifications();
    }
  });

  markAllButton.addEventListener("click", markAllNotificationsAsRead);

  notificationList.addEventListener("click", (event) => {
    const item = event.target.closest("[data-notification-id]");

    if (!item) return;

    const alertId = Number(item.dataset.notificationId);

    markNotificationAsRead(alertId);

    dropdown.hidden = true;

    const alertsNavigation = document.querySelector('[data-page="alerts"]');

    if (alertsNavigation) {
      alertsNavigation.click();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".notification-wrapper")) {
      dropdown.hidden = true;
    }
  });

  fetchNotifications();

  setInterval(fetchNotifications, NOTIFICATION_REFRESH_INTERVAL);
}

document.addEventListener("DOMContentLoaded", initializeNotifications);
