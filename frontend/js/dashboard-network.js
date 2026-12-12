// ==========================================
// NETWORK MONITORING
// ==========================================

let networkFetching = false;
let cachedNetworkInterfaces = [];

function formatBytes(bytes) {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];

  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1,
  );

  return `${(value / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
}

async function fetchNetworkMetrics() {
  if (networkFetching) return;

  networkFetching = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/network`);

    if (!response.ok) {
      throw new Error("Failed to fetch network metrics");
    }

    const data = await response.json();

    updateNetworkDashboard(data);

    console.log("Network metrics updated:", data);
  } catch (error) {
    console.error("Network monitoring error:", error);
  } finally {
    networkFetching = false;
  }
}

// Update network metrics on the page
function updateNetworkDashboard(data) {
  document.getElementById("network-download-speed").textContent =
    `${Number(data.download_mbps).toFixed(3)} Mbps`;

  document.getElementById("network-upload-speed").textContent =
    `${Number(data.upload_mbps).toFixed(3)} Mbps`;

  document.getElementById("network-total-downloaded").textContent = formatBytes(
    data.total_downloaded_bytes,
  );

  document.getElementById("network-total-uploaded").textContent = formatBytes(
    data.total_uploaded_bytes,
  );

  document.getElementById("network-packets-received").textContent = Number(
    data.packets_received,
  ).toLocaleString();

  document.getElementById("network-packets-sent").textContent = Number(
    data.packets_sent,
  ).toLocaleString();

  cachedNetworkInterfaces = data.interfaces || [];

  renderNetworkInterfaces(cachedNetworkInterfaces);

  updateNetworkInterfaceHistoryOptions(cachedNetworkInterfaces);

  document.getElementById("network-last-updated").textContent =
    `Last updated: ${new Date().toLocaleTimeString()}`;

  addNetworkHistory(data);
  checkNetworkUsageAlerts(data);

  updateNetworkSession(data.download_mbps, data.upload_mbps);
  initializeNetworkConnectivityHistory();
}

// Render network adapters
function renderNetworkInterfaces(interfaces) {
  const container = document.getElementById("network-interface-list");
  const countElement = document.getElementById("network-interface-count");

  const filter = document.getElementById("network-interface-filter").value;

  const filteredInterfaces = interfaces.filter((adapter) => {
    if (filter === "active") return adapter.is_up;
    if (filter === "inactive") return !adapter.is_up;

    return true;
  });

  countElement.textContent = `${filteredInterfaces.length} Adapters`;

  if (!filteredInterfaces.length) {
    container.innerHTML = `
      <div class="activity-empty">
        No network adapters found for this filter.
      </div>
    `;
    return;
  }

  container.innerHTML = filteredInterfaces
    .map((adapter) => {
      const statusClass = adapter.is_up ? "online" : "offline";
      const statusText = adapter.is_up ? "Active" : "Inactive";
      const adapterType = adapter.type || "Other";

      const downloadSpeed = Number(adapter.download_mbps || 0);
      const uploadSpeed = Number(adapter.upload_mbps || 0);

      const ipv4Addresses = adapter.ipv4.length
        ? adapter.ipv4.join(", ")
        : "Unavailable";

      const ipv6Addresses = adapter.ipv6.length
        ? adapter.ipv6.join(", ")
        : "Unavailable";

      const subnetMasks = adapter.subnet_masks?.length
        ? adapter.subnet_masks.join(", ")
        : "Unavailable";

      const macAddresses = adapter.mac_addresses?.length
        ? adapter.mac_addresses.join(", ")
        : "Unavailable";

      return `
      <div class="network-interface-card">
        <div class="network-interface-header">
          <div>
            <h4>${escapeHtml(adapter.name)}</h4>

            <span class="network-interface-type">
              ${escapeHtml(adapterType)}
            </span>
            <span class="network-interface-status ${statusClass}">
              ${statusText}
            </span>
          </div>

          <span class="network-interface-speed">
            ${adapter.speed_mbps} Mbps
          </span>
        </div>

        <div class="network-interface-details">
          <div class="network-interface-traffic">
            <div>
              <span>↓ Download</span>
              <strong>${downloadSpeed.toFixed(3)} Mbps</strong>
            </div>

            <div>
              <span>↑ Upload</span>
              <strong>${uploadSpeed.toFixed(3)} Mbps</strong>
            </div>
          </div>
          <div>
            <span>IPv4 Address</span>
            <strong>${escapeHtml(ipv4Addresses)}</strong>
          </div>

          <div>
            <span>IPv6 Address</span>
            <strong>${escapeHtml(ipv6Addresses)}</strong>
          </div>

          <div>
            <span>Subnet Mask</span>
            <strong>${escapeHtml(subnetMasks)}</strong>
          </div>

          <div>
            <span>MAC Address</span>
            <strong>${escapeHtml(macAddresses)}</strong>
          </div>

          <div>
            <span>MTU</span>
            <strong>${adapter.mtu}</strong>
          </div>
        </div>
      </div>
    `;
    })
    .join("");
}

// ==========================================
// NETWORK CONNECTIVITY DIAGNOSTICS
// ==========================================

async function runNetworkDiagnostics() {
  const button = document.getElementById("network-diagnostics-btn");
  const dnsStatus = document.getElementById("network-dns-status");
  const internetStatus = document.getElementById("network-internet-status");
  const latency = document.getElementById("network-latency");
  const errorMessage = document.getElementById("network-diagnostics-error");

  button.disabled = true;
  button.textContent = "Testing...";

  dnsStatus.textContent = "Checking...";
  internetStatus.textContent = "Checking...";
  latency.textContent = "--";
  errorMessage.hidden = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/network/diagnostics`);

    if (!response.ok) {
      throw new Error("Failed to run network diagnostics");
    }

    const data = await response.json();

    dnsStatus.textContent = data.dns_status;
    internetStatus.textContent = data.internet_status;

    latency.textContent =
      data.connection_latency_ms !== null
        ? `${data.connection_latency_ms} ms`
        : "--";

    if (data.error) {
      errorMessage.textContent = data.error;
      errorMessage.hidden = false;
    }
  } catch (error) {
    console.error("Network diagnostics error:", error);

    dnsStatus.textContent = "Error";
    internetStatus.textContent = "Unknown";
    latency.textContent = "--";

    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = "Run Test";
  }
}

// ==========================================
// NETWORK CONFIGURATION
// ==========================================

async function fetchNetworkConfiguration() {
  const errorElement = document.getElementById("network-config-error");

  try {
    const response = await fetch(`${API_BASE_URL}/api/network/configuration`);

    if (!response.ok) {
      throw new Error("Failed to retrieve network configuration");
    }

    const data = await response.json();

    document.getElementById("network-hostname").textContent =
      data.hostname || "Unavailable";

    document.getElementById("network-gateway-list").innerHTML = data.gateway
      ?.length
      ? data.gateway
          .map(
            (item) => `
            <div class="network-config-entry">
              <strong>${escapeHtml(item.address)}</strong>
              <small>${escapeHtml(item.adapter || "Unknown adapter")}</small>
            </div>
          `,
          )
          .join("")
      : "No gateway detected";

    document.getElementById("network-dns-list").innerHTML = data.dns_servers
      ?.length
      ? data.dns_servers
          .map(
            (item) => `
            <div class="network-config-entry">
              <strong>${escapeHtml(item.address)}</strong>
              <small>${escapeHtml(item.adapter || "Unknown adapter")}</small>
            </div>
          `,
          )
          .join("")
      : "No DNS servers detected";

    errorElement.textContent = data.error || "";
    errorElement.hidden = !data.error;
  } catch (error) {
    console.error("Network configuration error:", error);
    errorElement.textContent = error.message;
    errorElement.hidden = false;
  }
}

// ==========================================
// NETWORK TRAFFIC HISTORY
// ==========================================

let networkHistoryChart = null;
let networkHistory = [];
let networkHistoryRangeMinutes = 1;
let selectedNetworkInterface = "all";

let networkAlerts = [];

let networkAlertCooldowns = {
  download: 0,
  upload: 0,
};

let networkAlertConfiguration = {
  enabled: true,
  download_threshold_mbps: 50,
  upload_threshold_mbps: 20,
};

let networkAlertConfigurationLoaded = false;

const NETWORK_ALERT_CONFIG_REFRESH_MS = 30000;
const NETWORK_ALERT_COOLDOWN_MS = 30000;

const NETWORK_HISTORY_WINDOW_MS = 15 * 60 * 1000;

async function loadNetworkAlertConfiguration() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/configuration`);

    if (!response.ok) {
      throw new Error("Failed to load network alert configuration.");
    }

    const data = await response.json();
    const configuration = data.configuration.network_alerts;

    networkAlertConfiguration = {
      enabled: configuration.enabled,
      download_threshold_mbps: configuration.download_threshold_mbps,
      upload_threshold_mbps: configuration.upload_threshold_mbps,
    };

    // Keep the Network page controls synchronized.
    document.getElementById("network-alerts-enabled").checked =
      networkAlertConfiguration.enabled;

    document.getElementById("network-download-threshold").value =
      networkAlertConfiguration.download_threshold_mbps;

    document.getElementById("network-upload-threshold").value =
      networkAlertConfiguration.upload_threshold_mbps;

    networkAlertConfigurationLoaded = true;

    console.log(
      "Network alert configuration loaded:",
      networkAlertConfiguration,
    );
  } catch (error) {
    console.error("Network alert configuration error:", error);
  }
}

function initializeNetworkHistoryChart() {
  const canvas = document.getElementById("network-history-chart");

  if (!canvas || typeof Chart === "undefined") {
    console.error("Network history chart could not be initialized.");
    return;
  }

  networkHistoryChart = new Chart(canvas, {
    type: "line",

    data: {
      labels: [],
      datasets: [
        {
          label: "Download",
          data: [],
          borderColor: "#22c55e",
          backgroundColor: "rgba(34, 197, 94, 0.08)",
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
        {
          label: "Upload",
          data: [],
          borderColor: "#3b82f6",
          backgroundColor: "rgba(59, 130, 246, 0.08)",
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
      ],
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,

      interaction: {
        intersect: false,
        mode: "index",
      },

      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label}: ${context.parsed.y.toFixed(3)} Mbps`,
          },
        },
      },

      scales: {
        x: {
          ticks: {
            color: "#94a3b8",
            maxTicksLimit: 8,
            maxRotation: 0,
          },
          grid: {
            display: false,
          },
        },

        y: {
          beginAtZero: true,
          ticks: {
            color: "#94a3b8",
            callback: (value) => `${value} Mbps`,
          },
          grid: {
            color: "rgba(148, 163, 184, 0.12)",
          },
        },
      },
    },
  });
}

async function loadNetworkHistory() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/chart?range=1h`);

    if (!response.ok) {
      throw new Error("Unable to retrieve network history.");
    }

    const result = await response.json();

    const cutoff = Date.now() - NETWORK_HISTORY_WINDOW_MS;

    networkHistory = result.records
      .map((record) => ({
        timestamp: new Date(record.timestamp).getTime(),
        download: Number(record.download_mbps) || 0,
        upload: Number(record.upload_mbps) || 0,

        // Historical aggregate records do not contain
        // individual network interface information.
        interfaces: {},
      }))
      .filter(
        (item) => Number.isFinite(item.timestamp) && item.timestamp >= cutoff,
      )
      .sort((a, b) => a.timestamp - b.timestamp);

    updateNetworkHistoryChart();

    console.info(`Network history loaded: ${networkHistory.length} records.`);
  } catch (error) {
    console.error("Network history loading failed:", error);
  }
}

function addNetworkHistory(data) {
  const now = Date.now();

  const interfaceData = {};

  (data.interfaces || []).forEach((adapter) => {
    interfaceData[adapter.name] = {
      download: Number(adapter.download_mbps) || 0,
      upload: Number(adapter.upload_mbps) || 0,
    };
  });

  networkHistory.push({
    timestamp: now,

    download: Number(data.download_mbps) || 0,
    upload: Number(data.upload_mbps) || 0,

    interfaces: interfaceData,
  });

  networkHistory = networkHistory.filter(
    (item) => now - item.timestamp <= NETWORK_HISTORY_WINDOW_MS,
  );

  updateNetworkHistoryChart();
}

function updateNetworkHistoryChart() {
  if (!networkHistoryChart) return;

  const cutoff = Date.now() - networkHistoryRangeMinutes * 60 * 1000;

  const visibleHistory = networkHistory.filter(
    (item) => item.timestamp >= cutoff,
  );

  networkHistoryChart.data.labels = visibleHistory.map((item) =>
    new Date(item.timestamp).toLocaleTimeString(),
  );

  const downloadData = [];
  const uploadData = [];

  visibleHistory.forEach((item) => {
    let rates;

    if (selectedNetworkInterface === "all") {
      rates = {
        download: item.download,
        upload: item.upload,
      };
    } else {
      rates = item.interfaces[selectedNetworkInterface] || {
        download: 0,
        upload: 0,
      };
    }

    downloadData.push(rates.download);
    uploadData.push(rates.upload);
  });

  networkHistoryChart.data.datasets[0].data = downloadData;
  networkHistoryChart.data.datasets[1].data = uploadData;

  networkHistoryChart.update("none");
}

function exportNetworkHistoryCSV() {
  const cutoff = Date.now() - networkHistoryRangeMinutes * 60 * 1000;

  const visibleHistory = networkHistory.filter(
    (item) => item.timestamp >= cutoff,
  );

  if (visibleHistory.length === 0) {
    alert("No network history available to export.");
    return;
  }

  const rows = [
    ["Timestamp", "Network Interface", "Download (Mbps)", "Upload (Mbps)"],
  ];

  visibleHistory.forEach((item) => {
    if (selectedNetworkInterface === "all") {
      rows.push([
        new Date(item.timestamp).toLocaleString(),
        "All Interfaces",
        item.download.toFixed(3),
        item.upload.toFixed(3),
      ]);
    } else {
      const rates = item.interfaces[selectedNetworkInterface];

      rows.push([
        new Date(item.timestamp).toLocaleString(),
        selectedNetworkInterface,
        (rates?.download || 0).toFixed(3),
        (rates?.upload || 0).toFixed(3),
      ]);
    }
  });

  const csvContent = rows
    .map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");

  const blob = new Blob([csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `network-traffic-${new Date()
    .toISOString()
    .replace(/[:.]/g, "-")}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

function updateNetworkInterfaceHistoryOptions(interfaces) {
  const select = document.getElementById("network-history-interface");

  const currentSelection = selectedNetworkInterface;

  select.innerHTML = "";

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All Interfaces";

  select.appendChild(allOption);

  interfaces.forEach((adapter) => {
    const option = document.createElement("option");

    option.value = adapter.name;
    option.textContent = adapter.name;

    select.appendChild(option);
  });

  const selectionExists = interfaces.some(
    (adapter) => adapter.name === currentSelection,
  );

  selectedNetworkInterface = selectionExists ? currentSelection : "all";

  select.value = selectedNetworkInterface;
}

function checkNetworkUsageAlerts(data) {
  const status = document.getElementById("network-alert-status");

  if (!networkAlertConfigurationLoaded) {
    status.textContent = "Loading network alert configuration...";
    return;
  }

  if (!networkAlertConfiguration.enabled) {
    status.textContent = "Network usage alerts are disabled.";
    return;
  }

  const downloadThreshold = Number(
    networkAlertConfiguration.download_threshold_mbps,
  );

  const uploadThreshold = Number(
    networkAlertConfiguration.upload_threshold_mbps,
  );

  const now = Date.now();

  const downloadSpeed = Number(data.download_mbps) || 0;
  const uploadSpeed = Number(data.upload_mbps) || 0;

  let triggered = false;

  if (
    downloadThreshold > 0 &&
    downloadSpeed > downloadThreshold &&
    now - networkAlertCooldowns.download >= NETWORK_ALERT_COOLDOWN_MS
  ) {
    addNetworkAlert("Download", downloadSpeed, downloadThreshold);

    networkAlertCooldowns.download = now;
    triggered = true;
  }

  if (
    uploadThreshold > 0 &&
    uploadSpeed > uploadThreshold &&
    now - networkAlertCooldowns.upload >= NETWORK_ALERT_COOLDOWN_MS
  ) {
    addNetworkAlert("Upload", uploadSpeed, uploadThreshold);

    networkAlertCooldowns.upload = now;
    triggered = true;
  }

  status.textContent = triggered
    ? "High network usage detected!"
    : "Alerts are enabled. Monitoring network traffic.";
}

function addNetworkAlert(type, speed, threshold) {
  const alert = {
    type,
    speed,
    threshold,
    timestamp: Date.now(),
  };

  networkAlerts.unshift(alert);

  networkAlerts = networkAlerts.slice(0, 50);

  renderNetworkAlerts();
}

function renderNetworkAlerts() {
  const container = document.getElementById("network-alert-list");

  if (networkAlerts.length === 0) {
    container.innerHTML =
      '<p class="empty-alert-message">No alerts recorded yet.</p>';
    return;
  }

  container.innerHTML = networkAlerts
    .map(
      (alert) => `
        <div class="network-alert-item">
          <div class="network-alert-icon">!</div>

          <div class="network-alert-details">
            <strong>High ${escapeHtml(alert.type)} Usage</strong>
            <span>
              ${alert.speed.toFixed(2)} Mbps exceeded
              ${alert.threshold.toFixed(2)} Mbps
            </span>
            <small>${new Date(alert.timestamp).toLocaleString()}</small>
          </div>
        </div>
      `,
    )
    .join("");
}

// Initialize chart
initializeNetworkHistoryChart();

// ==========================================
// NETWORK USAGE STATISTICS
// ==========================================

let networkSession = {
  startedAt: Date.now(),
  totalDownloaded: 0,
  totalUploaded: 0,
  downloadSamples: [],
  uploadSamples: [],
  peakDownload: 0,
  peakUpload: 0,
  lastSample: null,
};

function updateNetworkSession(downloadMbps, uploadMbps) {
  const now = Date.now();

  downloadMbps = Number(downloadMbps) || 0;
  uploadMbps = Number(uploadMbps) || 0;

  if (networkSession.lastSample !== null) {
    const elapsed = (now - networkSession.lastSample) / 1000;

    networkSession.totalDownloaded +=
      ((downloadMbps * 1_000_000) / 8) * elapsed;

    networkSession.totalUploaded += ((uploadMbps * 1_000_000) / 8) * elapsed;
  }

  networkSession.lastSample = now;

  networkSession.downloadSamples.push(downloadMbps);
  networkSession.uploadSamples.push(uploadMbps);

  networkSession.peakDownload = Math.max(
    networkSession.peakDownload,
    downloadMbps,
  );

  networkSession.peakUpload = Math.max(networkSession.peakUpload, uploadMbps);

  renderNetworkSession();
}

function renderNetworkSession() {
  const averageDownload = networkSession.downloadSamples.length
    ? networkSession.downloadSamples.reduce((a, b) => a + b, 0) /
      networkSession.downloadSamples.length
    : 0;

  const averageUpload = networkSession.uploadSamples.length
    ? networkSession.uploadSamples.reduce((a, b) => a + b, 0) /
      networkSession.uploadSamples.length
    : 0;

  document.getElementById("network-session-downloaded").textContent =
    formatBytes(networkSession.totalDownloaded);

  document.getElementById("network-session-uploaded").textContent = formatBytes(
    networkSession.totalUploaded,
  );

  document.getElementById("network-average-download").textContent =
    `${averageDownload.toFixed(3)} Mbps`;

  document.getElementById("network-average-upload").textContent =
    `${averageUpload.toFixed(3)} Mbps`;

  document.getElementById("network-peak-download").textContent =
    `${networkSession.peakDownload.toFixed(3)} Mbps`;

  document.getElementById("network-peak-upload").textContent =
    `${networkSession.peakUpload.toFixed(3)} Mbps`;

  document.getElementById("network-session-duration").textContent =
    formatNetworkDuration(Date.now() - networkSession.startedAt);
}

function resetNetworkSession() {
  networkSession = {
    startedAt: Date.now(),
    totalDownloaded: 0,
    totalUploaded: 0,
    downloadSamples: [],
    uploadSamples: [],
    peakDownload: 0,
    peakUpload: 0,
    lastSample: null,
  };

  renderNetworkSession();
}

function formatNetworkDuration(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

// Load centralized network alert configuration.
loadNetworkAlertConfiguration();

// Refresh configuration periodically so Settings changes take effect.
setInterval(() => {
  loadNetworkAlertConfiguration();
}, NETWORK_ALERT_CONFIG_REFRESH_MS);
