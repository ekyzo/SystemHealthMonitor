let reportFetching = false;

const reportTableLabels = {
  metrics_history: "System Performance History",
  network_connectivity_history: "Network Connectivity History",
  system_alerts: "System Alerts",
  process_metrics_history: "Process Resource History",
  database_size_history: "Database Growth History",
  database_maintenance_history: "Database Maintenance History",
  windows_service_events: "Windows Service Failure Events",
};

async function generateReportPreview() {
  if (reportFetching) return;

  reportFetching = true;

  const previewButton = document.getElementById("report-preview-button");
  const message = document.getElementById("report-message");
  const previewSection = document.getElementById("report-preview-section");

  const hours = document.getElementById("report-period").value;

  previewButton.disabled = true;
  previewButton.textContent = "Generating...";

  message.hidden = true;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/reports/preview?hours=${hours}`,
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to generate report preview.");
    }

    renderReportPreview(data);

    previewSection.hidden = false;

    message.hidden = false;
    message.className = "report-message success";
    message.textContent = "Report preview generated successfully.";
  } catch (error) {
    console.error("Report preview error:", error);

    message.hidden = false;
    message.className = "report-message error";
    message.textContent = error.message;
  } finally {
    reportFetching = false;
    previewButton.disabled = false;
    previewButton.textContent = "Generate Preview";
  }
}

function renderReportPreview(report) {
  const metadata = report.metadata;
  const historicalSummary = report.historical_summary;

  const totalRecords = Object.values(historicalSummary).reduce(
    (total, item) => total + item.record_count,
    0,
  );

  const periodLabels = {
    24: "Last 24 Hours",
    168: "Last 7 Days",
    720: "Last 30 Days",
  };

  document.getElementById("report-period-description").textContent =
    `${periodLabels[metadata.period_hours] || "Custom Period"} report`;

  document.getElementById("report-generated-at").textContent =
    `Generated: ${new Date(metadata.generated_at).toLocaleString()}`;

  document.getElementById("report-period-value").textContent =
    periodLabels[metadata.period_hours] || `${metadata.period_hours} Hours`;

  document.getElementById("report-total-records").textContent =
    totalRecords.toLocaleString();

  const databaseSize = report.database_storage.total_size_mb ?? 0;

  document.getElementById("report-database-size").textContent =
    `${databaseSize.toFixed(2)} MB`;

  const tableBody = document.getElementById("report-breakdown-body");

  tableBody.innerHTML = Object.entries(historicalSummary)
    .map(([tableName, details]) => {
      const label = reportTableLabels[tableName] || tableName;

      const status = details.error ? "Unavailable" : "Collected";

      return `
                <tr>
                    <td>${escapeHtml(label)}</td>
                    <td>${details.record_count.toLocaleString()}</td>
                    <td>
                        <span class="${
                          details.error
                            ? "service-status-stopped"
                            : "service-status-running"
                        }">
                            ${status}
                        </span>
                    </td>
                </tr>
            `;
    })
    .join("");

  paginateTable("report-breakdown-body");
}

async function downloadSystemReport() {
  const downloadButton = document.getElementById("report-download-button");
  const message = document.getElementById("report-message");

  const hours = document.getElementById("report-period").value;

  downloadButton.disabled = true;
  downloadButton.textContent = "Preparing...";

  message.hidden = true;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/reports/export?hours=${hours}`,
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || "Unable to download report.");
    }

    const blob = await response.blob();

    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = `system_health_report_${hours}h.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(downloadUrl);

    message.hidden = false;
    message.className = "report-message success";
    message.textContent = "Report downloaded successfully.";
  } catch (error) {
    console.error("Report download error:", error);

    message.hidden = false;
    message.className = "report-message error";
    message.textContent = error.message;
  } finally {
    downloadButton.disabled = false;
    downloadButton.textContent = "Download CSV";
  }
}

function initializeReportsDashboard() {
  const previewButton = document.getElementById("report-preview-button");
  const downloadButton = document.getElementById("report-download-button");

  if (!previewButton || !downloadButton) return;

  paginateTable("report-breakdown-body");
  previewButton.addEventListener("click", generateReportPreview);

  downloadButton.addEventListener("click", downloadSystemReport);
}

async function loadScheduledReports() {
  const tableBody = document.getElementById("scheduled-reports-body");
  const message = document.getElementById("scheduled-reports-message");

  if (!tableBody) return;

  tableBody.innerHTML = `
        <tr>
            <td colspan="5">Loading scheduled reports...</td>
        </tr>
    `;
  paginateTable("scheduled-reports-body");

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/reports/scheduled?limit=100`,
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to load scheduled reports.");
    }

    if (data.reports.length === 0) {
      tableBody.innerHTML = `
                <tr>
                    <td colspan="5">No scheduled reports generated yet.</td>
                </tr>
            `;
      paginateTable("scheduled-reports-body");
      return;
    }

    tableBody.innerHTML = data.reports
      .map(
        (report) => `
            <tr>
                <td>${escapeHtml(report.filename)}</td>
                <td>${escapeHtml(report.report_type)}</td>
                <td>${new Date(report.created_at).toLocaleString()}</td>
                <td>${report.size_mb.toFixed(3)} MB</td>
                <td>
                    <button
                        class="secondary-button scheduled-report-download"
                        data-filename="${escapeHtml(report.filename)}"
                    >
                        Download
                    </button>
                </td>
            </tr>
        `,
      )
      .join("");

    paginateTable("scheduled-reports-body");

    message.hidden = true;
  } catch (error) {
    console.error("Scheduled report history error:", error);

    tableBody.innerHTML = `
            <tr>
                <td colspan="5">Unable to load scheduled reports.</td>
            </tr>
        `;
    paginateTable("scheduled-reports-body");

    message.hidden = false;
    message.className = "report-message error";
    message.textContent = error.message;
  }
}

async function downloadScheduledReport(filename, button) {
  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Preparing...";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/reports/scheduled/${encodeURIComponent(filename)}/download`,
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.detail || "Unable to download report.");
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } catch (error) {
    console.error("Scheduled report download error:", error);
    alert(error.message);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

function initializeScheduledReportHistory() {
  const refreshButton = document.getElementById(
    "scheduled-reports-refresh-button",
  );

  const tableBody = document.getElementById("scheduled-reports-body");

  if (!refreshButton || !tableBody) return;

  refreshButton.addEventListener("click", loadScheduledReports);

  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest(".scheduled-report-download");

    if (!button) return;

    downloadScheduledReport(button.dataset.filename, button);
  });

  loadScheduledReports();
}

document.addEventListener("DOMContentLoaded", initializeScheduledReportHistory);

document.addEventListener("DOMContentLoaded", initializeReportsDashboard);
