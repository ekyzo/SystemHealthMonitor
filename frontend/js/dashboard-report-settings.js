function updateReportSettingsAvailability() {
  const masterEnabled = document.getElementById(
    "report-schedule-enabled",
  ).checked;

  const dailyEnabled = document.getElementById("daily-report-enabled").checked;

  const weeklyEnabled = document.getElementById(
    "weekly-report-enabled",
  ).checked;

  // Daily report controls
  document.getElementById("daily-report-enabled").disabled = !masterEnabled;

  document.getElementById("daily-report-hour").disabled =
    !masterEnabled || !dailyEnabled;

  // Weekly report controls
  document.getElementById("weekly-report-enabled").disabled = !masterEnabled;

  document.getElementById("weekly-report-day").disabled =
    !masterEnabled || !weeklyEnabled;

  document.getElementById("weekly-report-hour").disabled =
    !masterEnabled || !weeklyEnabled;
}

function loadReportSettings(configuration) {
  const settings = configuration.reports || {};

  document.getElementById("report-schedule-enabled").checked =
    settings.enabled ?? true;

  document.getElementById("daily-report-enabled").checked =
    settings.daily_enabled ?? true;

  document.getElementById("daily-report-hour").value = String(
    settings.daily_hour ?? 8,
  );

  document.getElementById("weekly-report-enabled").checked =
    settings.weekly_enabled ?? true;

  document.getElementById("weekly-report-day").value = String(
    settings.weekly_day ?? 0,
  );

  document.getElementById("weekly-report-hour").value = String(
    settings.weekly_hour ?? 8,
  );

  updateReportSettingsAvailability();
}

async function saveReportSettings() {
  const button = document.getElementById("save-report-settings");
  const message = document.getElementById("report-settings-message");

  const configuration = {
    reports: {
      enabled: document.getElementById("report-schedule-enabled").checked,
      daily_enabled: document.getElementById("daily-report-enabled").checked,
      daily_hour: Number(document.getElementById("daily-report-hour").value),
      weekly_enabled: document.getElementById("weekly-report-enabled").checked,
      weekly_day: Number(document.getElementById("weekly-report-day").value),
      weekly_hour: Number(document.getElementById("weekly-report-hour").value),
    },
  };

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/configuration`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(configuration),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to save report settings.");
    }

    message.hidden = false;
    message.className = "settings-message success";
    message.textContent = "Report settings saved successfully.";
  } catch (error) {
    console.error("Report settings error:", error);

    message.hidden = false;
    message.className = "settings-message error";
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Save Report Settings";
  }
}

function initializeReportSettings() {
  const saveButton = document.getElementById("save-report-settings");

  if (!saveButton) return;

  saveButton.addEventListener("click", saveReportSettings);

  // Listen for changes to report schedule switches.
  document
    .getElementById("report-schedule-enabled")
    .addEventListener("change", updateReportSettingsAvailability);

  document
    .getElementById("daily-report-enabled")
    .addEventListener("change", updateReportSettingsAvailability);

  document
    .getElementById("weekly-report-enabled")
    .addEventListener("change", updateReportSettingsAvailability);

  fetch(`${API_BASE_URL}/api/configuration`)
    .then((response) => {
      if (!response.ok) {
        throw new Error("Unable to load report settings.");
      }

      return response.json();
    })
    .then((data) => {
      loadReportSettings(data.configuration || data);
    })
    .catch((error) => {
      console.error("Unable to load report settings:", error);
    });
}

document.addEventListener("DOMContentLoaded", initializeReportSettings);
