const DATABASE_MAINTENANCE_API_URL = `${API_BASE_URL}/api/database/maintenance`;

async function loadDatabaseMaintenanceHistory() {
  const tableBody = document.getElementById("database-maintenance-table-body");

  const errorElement = document.getElementById("database-maintenance-error");

  try {
    const response = await fetch(`${DATABASE_MAINTENANCE_API_URL}?limit=100`);

    if (!response.ok) {
      throw new Error("Failed to retrieve maintenance history.");
    }

    const data = await response.json();

    updateDatabaseMaintenanceTable(data);

    errorElement.textContent = "";
    errorElement.hidden = true;
  } catch (error) {
    console.error("Database maintenance history error:", error);

    errorElement.textContent = error.message;
    errorElement.hidden = false;
  }
}

function updateDatabaseMaintenanceTable(data) {
  const tableBody = document.getElementById("database-maintenance-table-body");

  const countElement = document.getElementById("database-maintenance-count");

  tableBody.innerHTML = "";

  countElement.textContent = `Showing ${data.total_records} records`;

  if (!data.records.length) {
    tableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    No maintenance history available yet.
                </td>
            </tr>
        `;
    paginateTable("database-maintenance-table-body");
    return;
  }

  data.records.forEach((record) => {
    const row = document.createElement("tr");

    const operationCell = document.createElement("td");
    operationCell.textContent = record.operation;

    const statusCell = document.createElement("td");

    const statusBadge = document.createElement("span");

    statusBadge.className = `maintenance-status maintenance-status-${record.status.toLowerCase()}`;

    statusBadge.textContent = record.status;

    statusCell.appendChild(statusBadge);

    const timestampCell = document.createElement("td");

    timestampCell.textContent = new Date(record.timestamp).toLocaleString();

    const durationCell = document.createElement("td");

    durationCell.textContent =
      record.duration_ms !== null
        ? `${record.duration_ms.toFixed(2)} ms`
        : "--";

    const detailsCell = document.createElement("td");

    detailsCell.textContent = record.details || "--";

    row.append(
      operationCell,
      statusCell,
      timestampCell,
      durationCell,
      detailsCell,
    );

    tableBody.appendChild(row);
  });

  paginateTable("database-maintenance-table-body");
}

function initializeDatabaseMaintenance() {
  const refreshButton = document.getElementById("database-maintenance-refresh");

  refreshButton.addEventListener("click", loadDatabaseMaintenanceHistory);

  loadDatabaseMaintenanceHistory();

  setInterval(() => {
    const databasePage = document.getElementById("database-page");

    if (databasePage && !databasePage.hidden) {
      loadDatabaseMaintenanceHistory();
    }
  }, 60000);
}

document.addEventListener("DOMContentLoaded", initializeDatabaseMaintenance);
