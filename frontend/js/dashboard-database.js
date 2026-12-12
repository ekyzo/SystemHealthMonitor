const DATABASE_API_URL = "/api/database";

function formatDatabaseSize(size) {
  if (size === undefined || size === null) {
    return "--";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(2)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function setDatabaseMessage(message, isError = false) {
  const element = document.getElementById("database-monitor-message");

  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#ef4444" : "";
}

async function loadDatabaseStatistics() {
  try {
    const response = await fetch(`${DATABASE_API_URL}/statistics`);

    if (!response.ok) {
      throw new Error("Failed to retrieve database statistics.");
    }

    const data = await response.json();

    const storage = data.storage;
    const records = data.record_counts;

    document.getElementById("database-total-size").textContent =
      formatDatabaseSize(storage.total_size_bytes);

    document.getElementById("database-file-size").textContent =
      formatDatabaseSize(storage.database_size_bytes);

    document.getElementById("database-total-records").textContent =
      data.total_records.toLocaleString();

    document.getElementById("database-storage-main").textContent =
      formatDatabaseSize(storage.database_size_bytes);

    document.getElementById("database-storage-wal").textContent =
      formatDatabaseSize(storage.wal_size_bytes);

    document.getElementById("database-storage-shm").textContent =
      formatDatabaseSize(storage.shm_size_bytes);

    document.getElementById("database-records-metrics").textContent =
      records.metrics_history.toLocaleString();

    document.getElementById("database-records-network").textContent =
      records.network_connectivity_history.toLocaleString();

    document.getElementById("database-records-alerts").textContent =
      records.system_alerts.toLocaleString();

    setDatabaseMessage(
      `Statistics updated at ${new Date().toLocaleTimeString()}.`,
    );
  } catch (error) {
    console.error("Database statistics error:", error);
    setDatabaseMessage(error.message, true);
  }
}

async function runDatabaseIntegrityCheck() {
  const button = document.getElementById("database-integrity-button");

  const statusElement = document.getElementById("database-integrity-status");

  const messageElement = document.getElementById("database-integrity-message");

  try {
    button.disabled = true;
    button.textContent = "Checking...";
    statusElement.textContent = "Checking";
    messageElement.textContent = "Running full integrity check...";

    const response = await fetch(
      `${DATABASE_API_URL}/statistics?include_integrity=true`,
    );

    if (!response.ok) {
      throw new Error("Database integrity check failed.");
    }

    const data = await response.json();
    const integrity = data.integrity;

    if (integrity.healthy) {
      statusElement.textContent = "Healthy";
      statusElement.style.color = "#22c55e";
      messageElement.textContent = "Database integrity verified successfully.";

      setDatabaseMessage("Full integrity check passed.");
    } else {
      statusElement.textContent = "Issue Detected";
      statusElement.style.color = "#ef4444";
      messageElement.textContent = integrity.messages.join(", ");

      setDatabaseMessage("Database integrity issues detected.", true);
    }
  } catch (error) {
    console.error("Database integrity error:", error);

    statusElement.textContent = "Check Failed";
    statusElement.style.color = "#ef4444";
    messageElement.textContent = error.message;

    setDatabaseMessage(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = "Run Full Integrity Check";
  }
}

function initializeDatabaseMonitoring() {
  const refreshButton = document.getElementById("database-refresh-button");

  const integrityButton = document.getElementById("database-integrity-button");

  if (!refreshButton || !integrityButton) return;

  refreshButton.addEventListener("click", loadDatabaseStatistics);

  integrityButton.addEventListener("click", runDatabaseIntegrityCheck);

  loadDatabaseStatistics();

  setInterval(() => {
    const databasePage = document.getElementById("database-page");

    if (databasePage && !databasePage.hidden) {
      loadDatabaseStatistics();
    }
  }, 30000);
}

document.addEventListener("DOMContentLoaded", initializeDatabaseMonitoring);
