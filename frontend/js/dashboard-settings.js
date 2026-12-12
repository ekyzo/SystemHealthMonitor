const SETTINGS_API_URL = "http://127.0.0.1:8000";

let notificationSettingsFetching = false;

async function fetchNotificationSettings() {
  if (notificationSettingsFetching) return;

  notificationSettingsFetching = true;

  const message = document.getElementById("notification-settings-message");

  try {
    const response = await fetch(
      `${SETTINGS_API_URL}/api/notifications/preferences`,
    );

    if (!response.ok) {
      throw new Error("Failed to retrieve notification preferences.");
    }

    const data = await response.json();
    const preferences = data.preferences;

    document.getElementById("notification-enabled").checked =
      preferences.enabled;

    document.getElementById("notification-cpu").checked =
      preferences.sources.cpu;

    document.getElementById("notification-memory").checked =
      preferences.sources.memory;

    document.getElementById("notification-disk").checked =
      preferences.sources.disk;

    document.getElementById("notification-warning").checked =
      preferences.severities.warning;

    document.getElementById("notification-critical").checked =
      preferences.severities.critical;

    message.textContent = "Preferences loaded.";
    message.className = "success";
  } catch (error) {
    console.error("Notification settings error:", error);

    message.textContent = error.message;
    message.className = "error";
  } finally {
    notificationSettingsFetching = false;
  }
}

async function saveNotificationSettings() {
  const button = document.getElementById("notification-settings-save");

  const message = document.getElementById("notification-settings-message");

  if (button.disabled) return;

  const preferences = {
    enabled: document.getElementById("notification-enabled").checked,

    sources: {
      cpu: document.getElementById("notification-cpu").checked,
      memory: document.getElementById("notification-memory").checked,
      disk: document.getElementById("notification-disk").checked,
    },

    severities: {
      warning: document.getElementById("notification-warning").checked,
      critical: document.getElementById("notification-critical").checked,
    },
  };

  button.disabled = true;
  button.textContent = "Saving...";
  message.textContent = "";

  try {
    const response = await fetch(
      `${SETTINGS_API_URL}/api/notifications/preferences`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preferences),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Failed to save notification preferences.",
      );
    }

    message.textContent = "Preferences saved successfully.";
    message.className = "success";
  } catch (error) {
    console.error("Save notification settings error:", error);

    message.textContent = error.message;
    message.className = "error";
  } finally {
    button.disabled = false;
    button.textContent = "Save Preferences";
  }
}

async function sendTestNotification() {
  const button = document.getElementById("notification-test-btn");
  const message = document.getElementById("notification-settings-message");

  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "Sending...";

  try {
    const response = await fetch(`${SETTINGS_API_URL}/api/notifications/test`, {
      method: "POST",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Failed to send test notification.");
    }

    message.textContent = "Test notification sent!";
    message.className = "success";
  } catch (error) {
    message.textContent = error.message;
    message.className = "error";
  } finally {
    button.disabled = false;
    button.textContent = "Test Notification";
  }
}

document
  .getElementById("notification-test-btn")
  .addEventListener("click", sendTestNotification);

// Save button
document
  .getElementById("notification-settings-save")
  .addEventListener("click", saveNotificationSettings);

// Load settings when the page opens
document.querySelectorAll(".nav-item").forEach((link) => {
  if (link.dataset.page === "settings") {
    link.addEventListener("click", () => {
      fetchNotificationSettings();
    });
  }
});
