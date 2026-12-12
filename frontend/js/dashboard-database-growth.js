let databaseGrowthChart = null;

async function loadDatabaseGrowth(days = 30) {
  const errorElement = document.getElementById("database-growth-error");

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/database/growth?days=${days}`,
    );

    if (!response.ok) {
      throw new Error("Failed to retrieve database storage history.");
    }

    const data = await response.json();

    updateDatabaseGrowth(data);

    errorElement.textContent = "";
    errorElement.hidden = true;
  } catch (error) {
    console.error("Database growth error:", error);

    errorElement.textContent = error.message;
    errorElement.hidden = false;
  }
}

function updateDatabaseGrowth(data) {
  const records = data.records;

  const emptyElement = document.getElementById("database-growth-empty");

  const chartElement = document.getElementById("database-growth-chart");

  document.getElementById("database-growth-snapshots").textContent =
    data.total_records.toLocaleString();

  document.getElementById("database-growth-total").textContent =
    `${data.growth_mb.toFixed(2)} MB`;

  if (!records.length) {
    emptyElement.hidden = false;
    chartElement.style.display = "none";

    if (databaseGrowthChart) {
      databaseGrowthChart.destroy();
      databaseGrowthChart = null;
    }

    document.getElementById("database-growth-start").textContent = "-- MB";

    document.getElementById("database-growth-current").textContent = "-- MB";

    return;
  }

  emptyElement.hidden = true;
  chartElement.style.display = "block";

  const firstRecord = records[0];
  const latestRecord = records[records.length - 1];

  document.getElementById("database-growth-start").textContent =
    `${(firstRecord.total_size_bytes / 1024 ** 2).toFixed(2)} MB`;

  document.getElementById("database-growth-current").textContent =
    `${(latestRecord.total_size_bytes / 1024 ** 2).toFixed(2)} MB`;

  const labels = records.map((record) =>
    new Date(record.timestamp).toLocaleString(),
  );

  const databaseSizes = records.map(
    (record) => record.database_size_bytes / 1024 ** 2,
  );

  const walSizes = records.map((record) => record.wal_size_bytes / 1024 ** 2);

  const shmSizes = records.map((record) => record.shm_size_bytes / 1024 ** 2);

  if (databaseGrowthChart) {
    databaseGrowthChart.destroy();
  }

  databaseGrowthChart = new Chart(chartElement, {
    type: "line",

    data: {
      labels,

      datasets: [
        {
          label: "Database",
          data: databaseSizes,
          borderColor: "#3b82f6",
          backgroundColor: "#3b82f620",
          fill: true,
          tension: 0.3,
        },
        {
          label: "WAL",
          data: walSizes,
          borderColor: "#f59e0b",
          tension: 0.3,
        },
        {
          label: "SHM",
          data: shmSizes,
          borderColor: "#10b981",
          tension: 0.3,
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
          display: true,
          position: "bottom",
        },

        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label}: ${context.parsed.y.toFixed(2)} MB`,
          },
        },
      },

      scales: {
        x: {
          ticks: {
            maxTicksLimit: 8,
          },
        },

        y: {
          beginAtZero: true,

          title: {
            display: true,
            text: "Storage (MB)",
          },
        },
      },
    },
  });
}

function initializeDatabaseGrowth() {
  const rangeSelector = document.getElementById("database-growth-range");

  rangeSelector.addEventListener("change", () => {
    loadDatabaseGrowth(Number(rangeSelector.value));
  });

  loadDatabaseGrowth(30);

  setInterval(() => {
    const databasePage = document.getElementById("database-page");

    if (databasePage && !databasePage.hidden) {
      loadDatabaseGrowth(Number(rangeSelector.value));
    }
  }, 60000);
}

document.addEventListener("DOMContentLoaded", initializeDatabaseGrowth);
