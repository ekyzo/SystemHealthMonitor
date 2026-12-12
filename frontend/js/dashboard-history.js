// ==========================================
// Historical Performance Dashboard
// ==========================================

let historyCharts = {};
let historyFetching = false;

const historyChartConfigurations = [
  {
    id: "history-cpu-chart",
    key: "cpu_usage",
    label: "CPU Usage",
    unit: "%",
    min: 0,
    max: 100,
  },
  {
    id: "history-memory-chart",
    key: "memory_usage",
    label: "Memory Usage",
    unit: "%",
    min: 0,
    max: 100,
  },
  {
    id: "history-disk-chart",
    key: "disk_usage",
    label: "Disk Usage",
    unit: "%",
    min: 0,
    max: 100,
  },
  {
    id: "history-download-chart",
    key: "download_mbps",
    label: "Download",
    unit: " Mbps",
    min: 0,
  },
  {
    id: "history-upload-chart",
    key: "upload_mbps",
    label: "Upload",
    unit: " Mbps",
    min: 0,
  },
];

function createHistoryChart(configuration) {
  const canvas = document.getElementById(configuration.id);

  if (!canvas) return null;

  return new Chart(canvas, {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label: configuration.label,
          data: [],
          borderColor: "#38bdf8",
          backgroundColor: "rgba(56, 189, 248, 0.10)",
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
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
            label: function (context) {
              return `${configuration.label}: ${Number(
                context.parsed.y,
              ).toFixed(2)}${configuration.unit}`;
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
            color: "rgba(148, 163, 184, 0.08)",
          },
        },
        y: {
          beginAtZero: true,
          ...(configuration.max !== undefined
            ? { max: configuration.max }
            : {}),
          ticks: {
            color: "#94a3b8",
            callback: function (value) {
              return `${value}${configuration.unit}`;
            },
          },
          grid: {
            color: "rgba(148, 163, 184, 0.08)",
          },
        },
      },
    },
  });
}

function initializeHistoryCharts() {
  historyChartConfigurations.forEach((configuration) => {
    if (historyCharts[configuration.id]) return;

    historyCharts[configuration.id] = createHistoryChart(configuration);
  });
}

async function fetchHistoricalPerformance() {
  if (historyFetching) return;

  historyFetching = true;

  const range = document.getElementById("history-range").value;
  const message = document.getElementById("history-message");
  const refreshButton = document.getElementById("history-refresh-btn");

  if (refreshButton) refreshButton.disabled = true;

  try {
    message.textContent = "Loading historical performance...";

    const [chartResponse, summaryResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/api/history/chart?range=${range}`),
      fetch(`${API_BASE_URL}/api/history/summary?range=${range}`),
    ]);

    if (!chartResponse.ok || !summaryResponse.ok) {
      throw new Error("Failed to retrieve historical performance.");
    }

    const chartData = await chartResponse.json();
    const summaryData = await summaryResponse.json();

    initializeHistoryCharts();

    updateHistoryCharts(chartData.records || []);
    updateHistorySummary(summaryData.summary || {});

    document.getElementById("history-last-updated").textContent =
      `Last updated: ${new Date().toLocaleTimeString()}`;

    message.textContent = `${chartData.total_points || 0} chart points loaded successfully.`;
  } catch (error) {
    console.error("Historical performance error:", error);
    message.textContent = error.message;
  } finally {
    historyFetching = false;

    if (refreshButton) refreshButton.disabled = false;
  }
}

function updateHistoryCharts(records) {
  historyChartConfigurations.forEach((configuration) => {
    const chart = historyCharts[configuration.id];

    if (!chart) return;

    chart.data.labels = records.map((record) => {
      const date = new Date(record.timestamp);

      return date.toLocaleString();
    });

    chart.data.datasets[0].data = records.map((record) => {
      return Number(record[configuration.key]) || 0;
    });

    chart.update("none");
  });
}

function updateHistorySummary(summary) {
  const summaryFields = [
    {
      id: "history-cpu-average",
      key: "average_cpu",
      suffix: "%",
    },
    {
      id: "history-memory-average",
      key: "average_memory",
      suffix: "%",
    },
    {
      id: "history-disk-average",
      key: "average_disk",
      suffix: "%",
    },
    {
      id: "history-download-average",
      key: "average_download",
      suffix: " Mbps",
    },
    {
      id: "history-upload-average",
      key: "average_upload",
      suffix: " Mbps",
    },
  ];

  summaryFields.forEach((field) => {
    const element = document.getElementById(field.id);

    if (!element) return;

    const value = summary[field.key];

    element.textContent =
      value === null || value === undefined
        ? "--"
        : `${Number(value).toFixed(2)}${field.suffix}`;
  });
}
