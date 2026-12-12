// ==========================================
// SYSTEM HEALTH DIAGNOSTICS
// ==========================================

let diagnosticsFetching = false;
let latestDiagnostics = null;

async function fetchSystemDiagnostics() {
  if (diagnosticsFetching) return;

  diagnosticsFetching = true;

  const refreshButton = document.getElementById("diagnostics-refresh-btn");

  const checksContainer = document.getElementById(
    "diagnostics-checks-container",
  );

  refreshButton.disabled = true;
  refreshButton.textContent = "Running...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/diagnostics`);

    if (!response.ok) {
      throw new Error("Failed to retrieve diagnostic results.");
    }

    const data = await response.json();

    latestDiagnostics = data;

    updateDiagnosticsOverview(data);
    renderDiagnosticChecks(data.checks || []);
    renderDiagnosticReport(data.checks || []);

    document.getElementById("diagnostics-last-checked").textContent =
      new Date().toLocaleString();
  } catch (error) {
    console.error("Diagnostics error:", error);

    checksContainer.innerHTML = `
            <div class="diagnostics-empty">
                Unable to retrieve diagnostic results.
            </div>
        `;

    document.getElementById("diagnostics-report-container").innerHTML = `
            <div class="diagnostic-report-item critical">
                ${escapeHtml(error.message)}
            </div>
        `;
  } finally {
    diagnosticsFetching = false;

    refreshButton.disabled = false;
    refreshButton.textContent = "Run Diagnostics";
  }
}

function updateDiagnosticsOverview(data) {
  const status = data.overall_status || "unknown";

  const statusElement = document.getElementById("diagnostics-overall-status");

  statusElement.textContent = status.toUpperCase();
  statusElement.className = `diagnostics-health-status ${status}`;

  const descriptions = {
    healthy: "All monitored components are within their configured thresholds.",
    warning: "Some components require attention.",
    critical: "Critical system conditions have been detected.",
    unknown: "System health could not be determined.",
  };

  document.getElementById("diagnostics-overall-description").textContent =
    descriptions[status] || descriptions.unknown;

  document.getElementById("diagnostics-healthy-count").textContent =
    data.healthy_checks ?? 0;

  document.getElementById("diagnostics-warning-count").textContent =
    data.warning_checks ?? 0;

  document.getElementById("diagnostics-critical-count").textContent =
    data.critical_checks ?? 0;

  document.getElementById("diagnostics-total-checks").textContent =
    `${data.total_checks ?? 0} checks`;
}

function normalizeDiagnosticStatus(status) {
  const normalizedStatus = String(status || "unknown").toLowerCase();

  const validStatuses = ["healthy", "warning", "critical"];

  return validStatuses.includes(normalizedStatus)
    ? normalizedStatus
    : "unknown";
}

function renderDiagnosticChecks(checks) {
  const container = document.getElementById("diagnostics-checks-container");

  if (!checks.length) {
    container.innerHTML = `
            <div class="diagnostics-empty">
                No diagnostic checks available.
            </div>
        `;

    return;
  }

  container.innerHTML = checks
    .map((check) => {
      const status = normalizeDiagnosticStatus(check.status);

      const value =
        typeof check.value === "boolean"
          ? check.value
            ? "Connected"
            : "Disconnected"
          : `${escapeHtml(check.value)}${escapeHtml(check.unit || "")}`;

      let thresholdText = "No threshold configured";

      if (
        check.warning_threshold !== undefined &&
        check.critical_threshold !== undefined
      ) {
        thresholdText =
          `Warning: ${escapeHtml(check.warning_threshold)}% · ` +
          `Critical: ${escapeHtml(check.critical_threshold)}%`;
      }

      return `
            <div class="diagnostic-component-card ${escapeHtml(status)}">

                <div class="diagnostic-component-header">

                    <h4>${escapeHtml(check.name)}</h4>

                    <span class="diagnostic-status-badge ${escapeHtml(status)}">
                        ${escapeHtml(status.toUpperCase())}
                    </span>

                </div>

                <div class="diagnostic-component-value">
                    ${value}
                </div>

                <p class="diagnostic-component-message">
                    ${escapeHtml(check.message || "No additional information.")}
                </p>

                <div class="diagnostic-threshold">
                    ${thresholdText}
                </div>

            </div>
        `;
    })
    .join("");
}

function renderDiagnosticReport(checks) {
  const container = document.getElementById("diagnostics-report-container");

  const issues = checks.filter((check) => {
    const status = normalizeDiagnosticStatus(check.status);

    return status === "warning" || status === "critical";
  });

  if (!issues.length) {
    container.innerHTML = `
            <div class="diagnostic-report-item healthy">
                <strong>All checks passed</strong>
                <p>No issues were detected based on the configured diagnostic rules.</p>
            </div>
        `;

    return;
  }

  container.innerHTML = issues
    .map((check) => {
      const status = check.status;

      return `
            <div class="diagnostic-report-item ${escapeHtml(status)}">

                <div class="diagnostic-report-heading">
                    <strong>${escapeHtml(check.name)}</strong>

                    <span>${escapeHtml(status.toUpperCase())}</span>
                </div>

                <p>${escapeHtml(check.message)}</p>

            </div>
        `;
    })
    .join("");
}

// Refresh button

document
  .getElementById("diagnostics-refresh-btn")
  .addEventListener("click", fetchSystemDiagnostics);
