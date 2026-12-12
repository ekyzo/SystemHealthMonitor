// ==========================================
// System Alerts Dashboard
// ==========================================

let systemAlerts = [];
let alertsFetching = false;

async function fetchSystemAlerts() {
  if (alertsFetching) return;

  alertsFetching = true;

  const tableBody = document.getElementById("alerts-table-body");
  const message = document.getElementById("alerts-message");

  try {
    message.textContent = "Loading system alerts...";

    const status = document.getElementById("alerts-status-filter").value;
    const severity = document.getElementById("alerts-severity-filter").value;
    const limit = document.getElementById("alerts-limit-filter").value;

    const parameters = new URLSearchParams();

    if (status) parameters.append("status", status);
    if (severity) parameters.append("severity", severity);

    parameters.append("limit", limit);

    const [alertsResponse, summaryResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/api/alerts?${parameters.toString()}`),
      fetch(`${API_BASE_URL}/api/alerts/summary`),
    ]);

    if (!alertsResponse.ok || !summaryResponse.ok) {
      throw new Error("Failed to retrieve system alerts.");
    }

    const alertsData = await alertsResponse.json();
    const summaryData = await summaryResponse.json();

    systemAlerts = alertsData.alerts || [];

    updateAlertSummary(summaryData.summary || {});
    renderSystemAlerts();

    document.getElementById("alerts-count").textContent =
      `${alertsData.total || 0} alerts`;

    message.textContent = "Alert information updated successfully.";
  } catch (error) {
    console.error("System alerts error:", error);
    message.textContent = error.message;

    tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="alert-empty-state">
                    Failed to load system alerts.
                </td>
            </tr>
        `;
    paginateTable("alerts-table-body");
  } finally {
    alertsFetching = false;
  }
}

// Update summary cards

function updateAlertSummary(summary) {
  const fields = {
    "alerts-total": summary.total,
    "alerts-active": summary.active,
    "alerts-acknowledged": summary.acknowledged,
    "alerts-resolved": summary.resolved,
    "alerts-critical": summary.critical,
    "alerts-warning": summary.warning,
  };

  Object.entries(fields).forEach(([id, value]) => {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value ?? 0;
    }
  });
}

// Render alert table

function renderSystemAlerts() {
  const tableBody = document.getElementById("alerts-table-body");

  if (!systemAlerts.length) {
    tableBody.innerHTML = `
            <tr>
                <td colspan="7" class="alert-empty-state">
                    No alerts found.
                </td>
            </tr>
        `;
    paginateTable("alerts-table-body");
    return;
  }

  tableBody.innerHTML = systemAlerts
    .map((alert) => {
      const severity = String(alert.severity || "").toLowerCase();
      const status = String(alert.status || "").toLowerCase();

      const canAcknowledge = status === "active";
      const canResolve = status !== "resolved";

      return `
            <tr>
                <td>${escapeHtml(formatAlertTimestamp(alert.timestamp))}</td>

                <td>
                    <span class="alert-severity alert-severity-${escapeHtml(severity)}">
                        ${escapeHtml(severity)}
                    </span>
                </td>

                <td>${escapeHtml(alert.source)}</td>

                <td>
                    <strong>${escapeHtml(alert.title)}</strong>
                    <div class="alert-description">
                        ${escapeHtml(alert.message)}
                    </div>
                </td>

                <td>
                    ${
                      alert.metric_value === null ||
                      alert.metric_value === undefined
                        ? "--"
                        : `${Number(alert.metric_value).toFixed(2)}%`
                    }
                </td>

                <td>
                    <span class="alert-status alert-status-${escapeHtml(status)}">
                        ${escapeHtml(status)}
                    </span>
                </td>

                <td>
                    <div class="alert-action-group">
                        <button
                            class="alert-action-btn"
                            data-alert-action="acknowledge"
                            data-alert-id="${Number(alert.id)}"
                            ${canAcknowledge ? "" : "disabled"}>
                            Acknowledge
                        </button>

                        <button
                            class="alert-action-btn"
                            data-alert-action="resolve"
                            data-alert-id="${Number(alert.id)}"
                            ${canResolve ? "" : "disabled"}>
                            Resolve
                        </button>
                    </div>
                </td>
            </tr>
        `;
    })
    .join("");

  paginateTable("alerts-table-body");
}

function formatAlertTimestamp(timestamp) {
  if (!timestamp) return "--";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleString();
}

// Acknowledge or resolve an alert

async function updateSystemAlert(alertId, action) {
  const actionLabels = {
    acknowledge: "acknowledge",
    resolve: "resolve",
  };

  if (!actionLabels[action]) return;

  const confirmed = confirm(
    `Are you sure you want to ${actionLabels[action]} alert #${alertId}?`,
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/alerts/${alertId}/${action}`,
      {
        method: "PATCH",
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.detail || result.message || "Failed to update alert.",
      );
    }

    await fetchSystemAlerts();
  } catch (error) {
    console.error("Alert update error:", error);

    document.getElementById("alerts-message").textContent = error.message;
  }
}

// Event delegation for alert actions

document
  .getElementById("alerts-table-body")
  .addEventListener("click", function (event) {
    const button = event.target.closest("[data-alert-action]");

    if (!button || button.disabled) return;

    const alertId = Number(button.dataset.alertId);
    const action = button.dataset.alertAction;

    updateSystemAlert(alertId, action);
  });
