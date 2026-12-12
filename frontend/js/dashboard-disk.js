let diskIoChart = null;
let diskHistory = {
  labels: [],
  read: [],
  write: [],
};

let diskFetching = false;

const DISK_HISTORY_LIMIT = 30;

async function fetchDiskMetrics() {
  if (diskFetching) return;

  diskFetching = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/disk`);

    if (!response.ok) {
      throw new Error("Failed to retrieve disk metrics.");
    }

    const data = await response.json();

    updateDiskSummary(data.summary);
    updateDiskIo(data.io);
    renderDiskPartitions(data.partitions);

    document.getElementById("disk-message").hidden = true;
  } catch (error) {
    console.error("Disk monitoring error:", error);

    const message = document.getElementById("disk-message");
    message.textContent = error.message;
    message.hidden = false;
  } finally {
    diskFetching = false;
  }
}

function updateDiskSummary(summary) {
  document.getElementById("disk-total-capacity").textContent =
    `${summary.total_capacity_gb} GB`;

  document.getElementById("disk-used-storage").textContent =
    `${summary.total_used_gb} GB`;

  document.getElementById("disk-free-storage").textContent =
    `${summary.total_free_gb} GB`;

  document.getElementById("disk-usage-percent").textContent =
    `${summary.usage_percent}%`;
}

async function loadDiskHistory() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/history/chart?range=1h`);

    if (!response.ok) {
      throw new Error("Failed to load historical disk metrics.");
    }

    const result = await response.json();

    const cutoff = Date.now() - 15 * 60 * 1000;

    const records = result.records
      .map((record) => ({
        timestamp: new Date(record.timestamp).getTime(),
        read: Number(record.read_mbps) || 0,
        write: Number(record.write_mbps) || 0,
      }))
      .filter(
        (record) =>
          Number.isFinite(record.timestamp) && record.timestamp >= cutoff,
      )
      .sort((a, b) => a.timestamp - b.timestamp);

    diskHistory.labels = records.map((record) =>
      new Date(record.timestamp).toLocaleTimeString(),
    );

    diskHistory.read = records.map((record) => record.read);
    diskHistory.write = records.map((record) => record.write);

    // Keep the latest 30 historical samples.
    if (diskHistory.labels.length > DISK_HISTORY_LIMIT) {
      diskHistory.labels = diskHistory.labels.slice(-DISK_HISTORY_LIMIT);
      diskHistory.read = diskHistory.read.slice(-DISK_HISTORY_LIMIT);
      diskHistory.write = diskHistory.write.slice(-DISK_HISTORY_LIMIT);
    }

    updateDiskIoChart();

    console.log(`Loaded ${records.length} historical disk I/O records.`);
  } catch (error) {
    console.error("Disk history loading error:", error);
  }
}

function updateDiskIo(io) {
  document.getElementById("disk-read-speed").textContent =
    `${io.read_mbps} MB/s`;

  document.getElementById("disk-write-speed").textContent =
    `${io.write_mbps} MB/s`;

  document.getElementById("disk-total-read").textContent =
    `${io.total_read_gb} GB`;

  document.getElementById("disk-total-write").textContent =
    `${io.total_write_gb} GB`;

  const now = new Date().toLocaleTimeString();

  diskHistory.labels.push(now);
  diskHistory.read.push(io.read_mbps);
  diskHistory.write.push(io.write_mbps);

  if (diskHistory.labels.length > DISK_HISTORY_LIMIT) {
    diskHistory.labels.shift();
    diskHistory.read.shift();
    diskHistory.write.shift();
  }

  updateDiskIoChart();
}

function updateDiskIoChart() {
  const canvas = document.getElementById("disk-io-chart");

  if (!canvas) return;

  if (!diskIoChart) {
    diskIoChart = new Chart(canvas, {
      type: "line",

      data: {
        labels: diskHistory.labels,

        datasets: [
          {
            label: "Read",
            data: diskHistory.read,
            borderColor: "#3b82f6",
            backgroundColor: "rgba(59, 130, 246, 0.1)",
            fill: true,
            tension: 0.35,
          },
          {
            label: "Write",
            data: diskHistory.write,
            borderColor: "#22c55e",
            backgroundColor: "rgba(34, 197, 94, 0.1)",
            fill: true,
            tension: 0.35,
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
            labels: {
              color: "#cbd5e1",
            },
          },
        },

        scales: {
          x: {
            ticks: {
              color: "#94a3b8",
            },
            grid: {
              color: "rgba(148, 163, 184, 0.08)",
            },
          },

          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "MB/s",
              color: "#94a3b8",
            },
            ticks: {
              color: "#94a3b8",
            },
            grid: {
              color: "rgba(148, 163, 184, 0.08)",
            },
          },
        },
      },
    });
  } else {
    diskIoChart.update("none");
  }
}

function renderDiskPartitions(partitions) {
  const container = document.getElementById("disk-partitions-container");

  if (!partitions || partitions.length === 0) {
    container.innerHTML = `
            <p class="events-empty">No accessible disk partitions found.</p>
        `;
    return;
  }

  container.innerHTML = partitions
    .map((partition) => {
      const usage = Number(partition.usage_percent) || 0;

      const statusClass =
        usage >= 90 ? "critical" : usage >= 75 ? "warning" : "normal";

      return `
            <div class="disk-partition-card">

                <div class="disk-partition-header">
                    <div>
                        <h4>${escapeHtml(partition.device)}</h4>
                        <span>${escapeHtml(partition.filesystem || "Unknown filesystem")}</span>
                    </div>

                    <span class="disk-usage-badge ${statusClass}">
                        ${usage}%
                    </span>
                </div>

                <div class="disk-progress-track">
                    <div
                        class="disk-progress-fill ${statusClass}"
                        style="width: ${Math.min(100, Math.max(0, usage))}%"
                    ></div>
                </div>

                <div class="disk-partition-stats">
                    <span>
                        Used: ${partition.used_gb} GB
                    </span>

                    <span>
                        Free: ${partition.free_gb} GB
                    </span>
                </div>

                <div class="disk-partition-total">
                    Total Capacity: ${partition.total_gb} GB
                </div>

            </div>
        `;
    })
    .join("");
}
