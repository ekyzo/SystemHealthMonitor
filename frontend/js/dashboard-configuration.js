const CONFIGURATION_API_URL = "http://127.0.0.1:8000";

let configurationFetching = false;

async function fetchApplicationConfiguration() {
  if (configurationFetching) return;

  configurationFetching = true;

  const message = document.getElementById("configuration-message");

  try {
    const response = await fetch(`${CONFIGURATION_API_URL}/api/configuration`);

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Failed to load configuration.");
    }

    const config = data.configuration;
    const thresholds = config.alert_thresholds;

    document.getElementById("config-cpu-warning").value =
      thresholds.cpu.warning;

    document.getElementById("config-cpu-critical").value =
      thresholds.cpu.critical;

    document.getElementById("config-memory-warning").value =
      thresholds.memory.warning;

    document.getElementById("config-memory-critical").value =
      thresholds.memory.critical;

    document.getElementById("config-disk-warning").value =
      thresholds.disk.warning;

    document.getElementById("config-disk-critical").value =
      thresholds.disk.critical;

    document.getElementById("config-collection-interval").value =
      config.monitoring.metrics_interval_seconds;

    document.getElementById("config-cleanup-interval").value =
      config.monitoring.cleanup_interval_hours;

    document.getElementById("config-retention-days").value =
      config.history.retention_days;

    document.getElementById("config-network-enabled").checked =
      config.network_alerts.enabled;

    document.getElementById("config-download-threshold").value =
      config.network_alerts.download_threshold_mbps;

    document.getElementById("config-upload-threshold").value =
      config.network_alerts.upload_threshold_mbps;

    message.textContent = "Configuration loaded.";
    message.className = "success";
  } catch (error) {
    console.error("Configuration loading error:", error);
    message.textContent = error.message;
    message.className = "error";
  } finally {
    configurationFetching = false;
  }
}

function getConfigurationUpdates() {
  return {
    alert_thresholds: {
      cpu: {
        warning: Number(document.getElementById("config-cpu-warning").value),
        critical: Number(document.getElementById("config-cpu-critical").value),
      },
      memory: {
        warning: Number(document.getElementById("config-memory-warning").value),
        critical: Number(
          document.getElementById("config-memory-critical").value,
        ),
      },
      disk: {
        warning: Number(document.getElementById("config-disk-warning").value),
        critical: Number(document.getElementById("config-disk-critical").value),
      },
    },
    monitoring: {
      metrics_interval_seconds: Number(
        document.getElementById("config-collection-interval").value,
      ),
      cleanup_interval_hours: Number(
        document.getElementById("config-cleanup-interval").value,
      ),
    },
    history: {
      retention_days: Number(
        document.getElementById("config-retention-days").value,
      ),
    },
    network_alerts: {
      enabled: document.getElementById("config-network-enabled").checked,
      download_threshold_mbps: Number(
        document.getElementById("config-download-threshold").value,
      ),
      upload_threshold_mbps: Number(
        document.getElementById("config-upload-threshold").value,
      ),
    },
  };
}

async function saveApplicationConfiguration() {
  const button = document.getElementById("configuration-save-btn");
  const message = document.getElementById("configuration-message");

  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const response = await fetch(`${CONFIGURATION_API_URL}/api/configuration`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(getConfigurationUpdates()),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Failed to save configuration.");
    }

    message.textContent = "Configuration saved successfully.";
    message.className = "success";
  } catch (error) {
    console.error("Configuration save error:", error);
    message.textContent = error.message;
    message.className = "error";
  } finally {
    button.disabled = false;
    button.textContent = "Save Configuration";
  }
}

async function resetApplicationConfiguration() {
  const button = document.getElementById("configuration-reset-btn");
  const message = document.getElementById("configuration-message");

  if (button.disabled) return;

  if (!confirm("Are you sure you want to reset all configuration settings?")) {
    return;
  }

  button.disabled = true;
  button.textContent = "Resetting...";

  try {
    const response = await fetch(
      `${CONFIGURATION_API_URL}/api/configuration/reset`,
      {
        method: "POST",
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Failed to reset configuration.");
    }

    await fetchApplicationConfiguration();

    message.textContent = "Configuration restored to defaults.";
    message.className = "success";
  } catch (error) {
    message.textContent = error.message;
    message.className = "error";
  } finally {
    button.disabled = false;
    button.textContent = "Reset Defaults";
  }
}

document
  .getElementById("configuration-save-btn")
  .addEventListener("click", saveApplicationConfiguration);

document
  .getElementById("configuration-reset-btn")
  .addEventListener("click", resetApplicationConfiguration);

document.querySelectorAll(".nav-item").forEach((link) => {
  if (link.dataset.page === "settings") {
    link.addEventListener("click", fetchApplicationConfiguration);
  }
});
