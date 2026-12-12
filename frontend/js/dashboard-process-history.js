let processHistoryCpuChart = null;
let processHistoryMemoryChart = null;
let processHistoryRefreshTimer = null;

const processHistorySelector = document.getElementById(
  "process-history-selector",
);

const processHistoryRange = document.getElementById("process-history-range");

const processHistoryRefreshButton = document.getElementById(
  "process-history-refresh",
);

const processHistoryMessage = document.getElementById(
  "process-history-message",
);

const processHistoryError = document.getElementById("process-history-error");

function formatProcessMemory(value) {
  if (!Number.isFinite(value)) {
    return "-- MB";
  }

  return `${value.toFixed(2)} MB`;
}

function updateProcessHistorySummary(records) {
  const cpuValues = records.map((record) => record.cpu_percent);
  const memoryValues = records.map((record) => record.memory_mb);

  const averageCpu = cpuValues.length
    ? cpuValues.reduce((sum, value) => sum + value, 0) / cpuValues.length
    : null;

  const maximumCpu = cpuValues.length ? Math.max(...cpuValues) : null;

  const averageMemory = memoryValues.length
    ? memoryValues.reduce((sum, value) => sum + value, 0) / memoryValues.length
    : null;

  const maximumMemory = memoryValues.length ? Math.max(...memoryValues) : null;

  document.getElementById("process-history-avg-cpu").textContent =
    averageCpu === null ? "--%" : `${averageCpu.toFixed(2)}%`;

  document.getElementById("process-history-max-cpu").textContent =
    maximumCpu === null ? "--%" : `${maximumCpu.toFixed(2)}%`;

  document.getElementById("process-history-avg-memory").textContent =
    formatProcessMemory(averageMemory);

  document.getElementById("process-history-max-memory").textContent =
    formatProcessMemory(maximumMemory);
}

function aggregateProcessHistory(records) {
  const grouped = new Map();

  records.forEach((record) => {
    const timestamp = record.timestamp;

    if (!grouped.has(timestamp)) {
      grouped.set(timestamp, {
        timestamp,
        cpu_percent: 0,
        memory_mb: 0,
      });
    }

    const entry = grouped.get(timestamp);

    entry.cpu_percent += Number(record.cpu_percent) || 0;
    entry.memory_mb += Number(record.memory_mb) || 0;
  });

  return Array.from(grouped.values()).sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp),
  );
}

function destroyProcessHistoryCharts() {
  if (processHistoryCpuChart) {
    processHistoryCpuChart.destroy();
    processHistoryCpuChart = null;
  }

  if (processHistoryMemoryChart) {
    processHistoryMemoryChart.destroy();
    processHistoryMemoryChart = null;
  }
}

function createProcessHistoryCharts(records) {
  destroyProcessHistoryCharts();

  const labels = records.map((record) =>
    new Date(record.timestamp).toLocaleString(),
  );

  const cpuValues = records.map((record) => record.cpu_percent);
  const memoryValues = records.map((record) => record.memory_mb);

  processHistoryCpuChart = new Chart(
    document.getElementById("process-history-cpu-chart"),
    {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "CPU Usage",
            data: cpuValues,
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56, 189, 248, 0.12)",
            fill: true,
            tension: 0.3,
            pointRadius: 2,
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
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "CPU (%)",
            },
          },
        },
      },
    },
  );

  processHistoryMemoryChart = new Chart(
    document.getElementById("process-history-memory-chart"),
    {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Memory Usage",
            data: memoryValues,
            borderColor: "#a78bfa",
            backgroundColor: "rgba(167, 139, 250, 0.12)",
            fill: true,
            tension: 0.3,
            pointRadius: 2,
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
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Memory (MB)",
            },
          },
        },
      },
    },
  );
}

function updateProcessHistoryDashboard(allRecords) {
  const selectedProcess = processHistorySelector.value;

  const filteredRecords = allRecords.filter(
    (record) => record.process_name === selectedProcess,
  );

  const aggregatedRecords = aggregateProcessHistory(filteredRecords);

  if (aggregatedRecords.length === 0) {
    destroyProcessHistoryCharts();
    updateProcessHistorySummary([]);

    processHistoryMessage.textContent =
      "No historical records found for this process and time range.";

    return;
  }

  updateProcessHistorySummary(aggregatedRecords);
  createProcessHistoryCharts(aggregatedRecords);

  processHistoryMessage.textContent =
    `${filteredRecords.length} historical records across ` +
    `${aggregatedRecords.length} collection intervals.`;
}

function populateProcessHistorySelector(records) {
  const currentSelection = processHistorySelector.value;

  const processNames = [
    ...new Set(records.map((record) => record.process_name).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));

  processHistorySelector.innerHTML = "";

  processNames.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    processHistorySelector.appendChild(option);
  });

  if (processNames.includes(currentSelection)) {
    processHistorySelector.value = currentSelection;
  } else if (processNames.length > 0) {
    processHistorySelector.value = processNames[0];
  }
}

async function loadProcessHistory() {
  processHistoryError.textContent = "";
  processHistoryMessage.textContent = "Loading process history...";

  try {
    const hours = processHistoryRange.value;

    const response = await fetch(`/api/processes/history?hours=${hours}`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error("Unable to retrieve process history.");
    }

    populateProcessHistorySelector(data.records);

    if (data.records.length === 0) {
      destroyProcessHistoryCharts();
      updateProcessHistorySummary([]);

      processHistoryMessage.textContent =
        "No process history available yet. Please wait for the next collection.";

      return;
    }

    updateProcessHistoryDashboard(data.records);
  } catch (error) {
    console.error("Process history error:", error);

    processHistoryError.textContent = `Failed to load process history: ${error.message}`;

    processHistoryMessage.textContent = "Unable to retrieve process history.";
  }
}

function initializeProcessHistoryDashboard() {
  if (
    !processHistorySelector ||
    !processHistoryRange ||
    !processHistoryRefreshButton
  ) {
    return;
  }

  processHistorySelector.addEventListener("change", () => loadProcessHistory());

  processHistoryRange.addEventListener("change", loadProcessHistory);

  processHistoryRefreshButton.addEventListener("click", loadProcessHistory);

  loadProcessHistory();

  processHistoryRefreshTimer = setInterval(() => {
    const processesPage = document.getElementById("processes-page");

    if (processesPage && !processesPage.hidden) {
      loadProcessHistory();
    }
  }, 60000);
}

initializeProcessHistoryDashboard();
