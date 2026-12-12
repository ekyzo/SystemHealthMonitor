const API_BASE_URL = "http://127.0.0.1:8000";

// ==================================================
// CHART DATA AND CONFIGURATION
// ==================================================

const HISTORY_WINDOW_MS = 15 * 60 * 1000;
let selectedRangeMinutes = 1;

const chartTimestamps = [];
const chartLabels = [];
const cpuHistory = [];
const memoryHistory = [];
const uploadHistory = [];
const downloadHistory = [];

function createLineChart(canvasId, label, color) {
  return new Chart(document.getElementById(canvasId), {
    type: "line",

    data: {
      labels: chartLabels,

      datasets: [
        {
          label: label,
          data: [],
          borderColor: color,
          backgroundColor: color + "22",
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
      animation: {
        duration: 300,
      },
      interaction: {
        intersect: false,
        mode: "index",
      },
      plugins: {
        legend: {
          labels: {
            color: "#f1f5f9",
            usePointStyle: true,
            pointStyle: "circle",
          },
        },
        tooltip: {
          enabled: true,
          backgroundColor: "#0f172a",
          titleColor: "#f8fafc",
          bodyColor: "#cbd5e1",
          borderColor: "#334155",
          borderWidth: 1,
          padding: 12,
          displayColors: true,
          callbacks: {
            label: function (context) {
              return `${context.dataset.label}: ${context.parsed.y}%`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            color: "#94a3b8",
            maxTicksLimit: 8,
          },
          grid: {
            color: "#334155",
          },
        },
        y: {
          beginAtZero: true,
          max: 100,
          ticks: {
            color: "#94a3b8",
            callback: (value) => value + "%",
          },
          grid: {
            color: "#334155",
          },
        },
      },
    },
  });
}

const cpuChart = createLineChart("cpuChart", "CPU Usage", "#3b82f6");

const memoryChart = createLineChart("memoryChart", "Memory Usage", "#22c55e");

const networkChart = new Chart(document.getElementById("networkChart"), {
  type: "line",

  data: {
    labels: chartLabels,

    datasets: [
      {
        label: "Upload",
        data: uploadHistory,
        borderColor: "#f59e0b",
        backgroundColor: "#f59e0b22",
        fill: false,
        tension: 0.3,
        pointRadius: 0,
      },
      {
        label: "Download",
        data: downloadHistory,
        borderColor: "#22c55e",
        backgroundColor: "#22c55e22",
        fill: false,
        tension: 0.3,
        pointRadius: 0,
      },
    ],
  },

  options: {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 300,
    },
    interaction: {
      intersect: false,
      mode: "index",
    },
    plugins: {
      legend: {
        labels: {
          color: "#f1f5f9",
          usePointStyle: true,
          pointStyle: "circle",
        },
      },
      tooltip: {
        backgroundColor: "#0f172a",
        titleColor: "#f8fafc",
        bodyColor: "#cbd5e1",
        borderColor: "#334155",
        borderWidth: 1,
        padding: 12,
        callbacks: {
          label: function (context) {
            return `${context.dataset.label}: ${context.parsed.y.toFixed(2)} Mbps`;
          },
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: "#94a3b8",
          maxTicksLimit: 8,
        },
        grid: {
          color: "#334155",
        },
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: "#94a3b8",
          callback: (value) => value + " Mbps",
        },
        grid: {
          color: "#334155",
        },
      },
    },
  },
});

async function loadDashboardChartHistory() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/chart?range=1h`);

    if (!response.ok) {
      throw new Error("Unable to retrieve dashboard chart history.");
    }

    const result = await response.json();

    const cutoff = Date.now() - HISTORY_WINDOW_MS;

    // Clear existing chart data before loading database records.
    chartTimestamps.length = 0;
    chartLabels.length = 0;
    cpuHistory.length = 0;
    memoryHistory.length = 0;
    uploadHistory.length = 0;
    downloadHistory.length = 0;

    // Load only the latest 15 minutes.
    const records = result.records
      .map((record) => ({
        ...record,
        timestampMs: new Date(record.timestamp).getTime(),
      }))
      .filter(
        (record) =>
          Number.isFinite(record.timestampMs) && record.timestampMs >= cutoff,
      )
      .sort((a, b) => a.timestampMs - b.timestampMs);

    records.forEach((record) => {
      chartTimestamps.push(record.timestampMs);

      chartLabels.push(new Date(record.timestampMs).toLocaleTimeString());

      cpuHistory.push(Number(record.cpu_usage));
      memoryHistory.push(Number(record.memory_usage));
      uploadHistory.push(Number(record.upload_mbps));
      downloadHistory.push(Number(record.download_mbps));
    });

    renderCharts();

    console.info(`Dashboard chart history loaded: ${records.length} records.`);
  } catch (error) {
    console.error("Dashboard chart history loading failed:", error);
  }
}

function updateCharts(data) {
  const now = Date.now();

  chartTimestamps.push(now);
  chartLabels.push(new Date(now).toLocaleTimeString());

  cpuHistory.push(data.cpu.usage_percent);
  memoryHistory.push(data.memory.usage_percent);
  uploadHistory.push(data.network.upload_mbps);
  downloadHistory.push(data.network.download_mbps);

  // Keep only the latest 15 minutes of history
  const cutoff = now - HISTORY_WINDOW_MS;

  while (chartTimestamps.length > 0 && chartTimestamps[0] < cutoff) {
    chartTimestamps.shift();
    chartLabels.shift();
    cpuHistory.shift();
    memoryHistory.shift();
    uploadHistory.shift();
    downloadHistory.shift();
  }

  renderCharts();
}

function renderCharts() {
  const cutoff = Date.now() - selectedRangeMinutes * 60 * 1000;

  const visibleIndexes = chartTimestamps
    .map((timestamp, index) => ({
      timestamp,
      index,
    }))
    .filter((item) => item.timestamp >= cutoff)
    .map((item) => item.index);

  const labels = visibleIndexes.map((index) => chartLabels[index]);
  const cpuData = visibleIndexes.map((index) => cpuHistory[index]);
  const memoryData = visibleIndexes.map((index) => memoryHistory[index]);
  const uploadData = visibleIndexes.map((index) => uploadHistory[index]);
  const downloadData = visibleIndexes.map((index) => downloadHistory[index]);

  cpuChart.data.labels = labels;
  cpuChart.data.datasets[0].data = cpuData;

  memoryChart.data.labels = labels;
  memoryChart.data.datasets[0].data = memoryData;

  networkChart.data.labels = labels;
  networkChart.data.datasets[0].data = uploadData;
  networkChart.data.datasets[1].data = downloadData;

  cpuChart.update();
  memoryChart.update();
  networkChart.update();
}

let isFetching = false;
let monitoringPaused = false;

function setConnectionStatus(message, status) {
  const indicator = document.getElementById("connection-indicator");
  const statusText = document.getElementById("connection-status");

  statusText.textContent = message;

  indicator.className = "status-dot";

  if (status === "online") {
    indicator.classList.add("online");
  } else if (status === "offline") {
    indicator.classList.add("offline");
  }
}

async function fetchSystemMetrics() {
  if (isFetching) return;

  isFetching = true;

  const refreshButton = document.getElementById("refresh-button");

  refreshButton.disabled = true;
  refreshButton.textContent = "Refreshing...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/system`);

    if (!response.ok) {
      throw new Error("Unable to retrieve system metrics");
    }

    const data = await response.json();

    updateDashboard(data);

    setConnectionStatus("Connected", "online");

    document.getElementById("last-updated").textContent =
      `Last updated: ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    console.error("System monitoring error:", error);

    setConnectionStatus("Connection issue", "offline");
  } finally {
    isFetching = false;

    refreshButton.disabled = false;
    refreshButton.textContent = "↻ Refresh";
  }
}

function updateDashboard(data) {
  // CPU
  document.getElementById("cpu-usage").textContent =
    `${data.cpu.usage_percent}%`;

  updateProgressBar("cpu-progress", data.cpu.usage_percent);

  document.getElementById("cpu-details").textContent =
    `${data.cpu.logical_cores} logical cores`;

  // Memory
  document.getElementById("memory-usage").textContent =
    `${data.memory.usage_percent}%`;

  updateProgressBar("memory-progress", data.memory.usage_percent);

  document.getElementById("memory-details").textContent =
    `${data.memory.used_gb} GB used of ${data.memory.total_gb} GB`;

  // Disk
  document.getElementById("disk-usage").textContent =
    `${data.disk.usage_percent}%`;

  updateProgressBar("disk-progress", data.disk.usage_percent);

  document.getElementById("disk-details").textContent =
    `${data.disk.free_gb} GB available of ${data.disk.total_gb} GB`;

  // Network
  document.getElementById("upload-speed").textContent =
    `${data.network.upload_mbps} Mbps`;

  document.getElementById("download-speed").textContent =
    `${data.network.download_mbps} Mbps`;

  // System
  document.getElementById("hostname").textContent = data.system.hostname;

  document.getElementById("operating-system").textContent =
    data.system.platform;

  document.getElementById("uptime").textContent = formatUptime(
    data.system.uptime_seconds,
  );

  updateCharts(data);
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  return `${days}d ${hours}h ${minutes}m`;
}

function updateProgressBar(elementId, percentage) {
  const element = document.getElementById(elementId);

  const safePercentage = Math.max(0, Math.min(100, Number(percentage) || 0));

  element.style.width = `${safePercentage}%`;

  element.classList.remove("warning", "danger");

  if (safePercentage >= 90) {
    element.classList.add("danger");
  } else if (safePercentage >= 75) {
    element.classList.add("warning");
  }
}
