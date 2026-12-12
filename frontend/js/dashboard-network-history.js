// ==========================================
// NETWORK CONNECTIVITY HISTORY
// ==========================================

const NETWORK_HISTORY_REFRESH_INTERVAL = 60000;

let networkConnectivityHistoryChart = null;
let networkConnectivityHistoryInitialized = false;
let networkConnectivityHistoryFetching = false;

let selectedConnectivityHistoryRange = "1h";

function initializeNetworkConnectivityHistory() {
  if (networkConnectivityHistoryInitialized) return;

  const rangeSelect = document.getElementById(
    "network-connectivity-history-range",
  );

  if (!rangeSelect) return;

  rangeSelect.addEventListener("change", () => {
    selectedConnectivityHistoryRange = rangeSelect.value;
    fetchNetworkConnectivityHistory();
  });

  selectedConnectivityHistoryRange = rangeSelect.value;

  networkConnectivityHistoryInitialized = true;

  initializeNetworkConnectivityHistoryChart();

  fetchNetworkConnectivityHistory();

  setInterval(
    fetchNetworkConnectivityHistory,
    NETWORK_HISTORY_REFRESH_INTERVAL,
  );
}

function initializeNetworkConnectivityHistoryChart() {
  const canvas = document.getElementById("network-connectivity-history-chart");

  if (!canvas || typeof Chart === "undefined") {
    console.error(
      "Network connectivity history chart could not be initialized.",
    );
    return;
  }

  networkConnectivityHistoryChart = new Chart(canvas, {
    type: "line",

    data: {
      labels: [],
      datasets: [
        {
          label: "Connection Latency",
          data: [],
          borderColor: "#8b5cf6",
          backgroundColor: "rgba(139, 92, 246, 0.10)",
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
          pointHoverRadius: 5,
          spanGaps: false,
          yAxisID: "y",
        },
        {
          label: "Connection Status",
          data: [],
          borderColor: "#22c55e",
          backgroundColor: "#22c55e",
          borderWidth: 0,
          pointRadius: 4,
          pointHoverRadius: 6,
          showLine: false,
          yAxisID: "y1",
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
          display: true,
          labels: {
            color: "#94a3b8",
          },
        },

        tooltip: {
          callbacks: {
            label: (context) => {
              const value = context.parsed.y;

              return value === null
                ? "Latency: Unavailable"
                : `Latency: ${value.toFixed(2)} ms`;
            },
          },
        },
      },

      scales: {
        x: {
          ticks: {
            color: "#94a3b8",
            maxTicksLimit: 10,
            maxRotation: 0,
          },
          grid: {
            display: false,
          },
        },

        y: {
          beginAtZero: true,

          title: {
            display: true,
            text: "Latency (ms)",
            color: "#94a3b8",
          },

          ticks: {
            color: "#94a3b8",
            callback: (value) => `${value} ms`,
          },

          grid: {
            color: "rgba(148, 163, 184, 0.12)",
          },
        },

        y1: {
          position: "right",
          min: 0,
          max: 100,

          title: {
            display: true,
            text: "Connection Status",
            color: "#94a3b8",
          },

          ticks: {
            stepSize: 100,
            color: "#94a3b8",
            callback: (value) => {
              return value === 100
                ? "Connected"
                : value === 0
                  ? "Disconnected"
                  : "";
            },
          },

          grid: {
            drawOnChartArea: false,
          },
        },
      },
    },
  });
}

async function fetchNetworkConnectivityHistory() {
  if (networkConnectivityHistoryFetching) return;

  networkConnectivityHistoryFetching = true;

  const errorElement = document.getElementById(
    "network-connectivity-history-error",
  );

  errorElement.hidden = true;

  try {
    const range = selectedConnectivityHistoryRange;

    const [historyResponse, summaryResponse] = await Promise.all([
      fetch(`${API_BASE_URL}/api/network/history?time_range=${range}`),
      fetch(`${API_BASE_URL}/api/network/history/summary?time_range=${range}`),
    ]);

    if (!historyResponse.ok || !summaryResponse.ok) {
      throw new Error("Failed to retrieve network connectivity history.");
    }

    const [historyData, summaryData] = await Promise.all([
      historyResponse.json(),
      summaryResponse.json(),
    ]);

    updateNetworkConnectivitySummary(summaryData);
    updateNetworkConnectivityHistoryChart(historyData.records || []);
  } catch (error) {
    console.error("Network connectivity history error:", error);

    errorElement.textContent = error.message;
    errorElement.hidden = false;
  } finally {
    networkConnectivityHistoryFetching = false;
  }
}

function updateNetworkConnectivitySummary(data) {
  const formatLatency = (value) => {
    return value !== null && value !== undefined
      ? `${Number(value).toFixed(2)} ms`
      : "--";
  };

  document.getElementById("network-history-average-latency").textContent =
    formatLatency(data.average_latency_ms);

  document.getElementById("network-history-min-latency").textContent =
    formatLatency(data.minimum_latency_ms);

  document.getElementById("network-history-max-latency").textContent =
    formatLatency(data.maximum_latency_ms);

  document.getElementById("network-history-success-rate").textContent =
    `${Number(data.connection_success_rate_percent || 0).toFixed(2)}%`;

  document.getElementById("network-history-total-checks").textContent = Number(
    data.total_checks || 0,
  ).toLocaleString();

  document.getElementById("network-history-dns-success").textContent =
    `${Number(data.dns_success_rate_percent || 0).toFixed(2)}%`;

  document.getElementById("network-history-failed-attempts").textContent =
    Number(data.failed_attempts || 0).toLocaleString();
}

function updateNetworkConnectivityHistoryChart(records) {
  if (!networkConnectivityHistoryChart) return;

  networkConnectivityHistoryChart.data.labels = records.map((record) => {
    const timestamp = new Date(record.timestamp);

    if (
      selectedConnectivityHistoryRange === "7d" ||
      selectedConnectivityHistoryRange === "30d"
    ) {
      return timestamp.toLocaleString();
    }

    return timestamp.toLocaleTimeString();
  });

  // Latency dataset
  networkConnectivityHistoryChart.data.datasets[0].data = records.map(
    (record) => {
      return record.connection_latency_ms !== null
        ? Number(record.connection_latency_ms)
        : null;
    },
  );

  // Connection status dataset
  networkConnectivityHistoryChart.data.datasets[1].data = records.map(
    (record) => {
      return record.internet_status === "Connected"
        ? 100
        : record.internet_status === "Disconnected"
          ? 0
          : null;
    },
  );

  networkConnectivityHistoryChart.data.datasets[1].pointBackgroundColor =
    records.map((record) => {
      return record.internet_status === "Connected" ? "#22c55e" : "#ef4444";
    });

  networkConnectivityHistoryChart.update("none");
}
