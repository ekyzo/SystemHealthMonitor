const smartDiskContainer = document.getElementById("smart-disk-container");
const smartDiskMessage = document.getElementById("smart-disk-message");
const smartDiskError = document.getElementById("smart-disk-error");
const smartDiskRefreshButton = document.getElementById("smart-disk-refresh");

function formatDiskSize(bytes) {
  if (bytes === null || bytes === undefined) {
    return "Unavailable";
  }

  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatSmartValue(value, unit = "") {
  if (value === null || value === undefined || value === "") {
    return "Unavailable";
  }

  return `${value}${unit}`;
}

function getSmartStatusClass(status) {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "healthy" || normalized === "ok") {
    return "smart-status-healthy";
  }

  if (normalized.includes("warning") || normalized.includes("degraded")) {
    return "smart-status-warning";
  }

  if (
    normalized.includes("unhealthy") ||
    normalized.includes("failed") ||
    normalized.includes("error")
  ) {
    return "smart-status-critical";
  }

  return "smart-status-unknown";
}

function createSmartDiskCard(disk, index) {
  const card = document.createElement("div");
  card.className = "smart-disk-card";

  const healthStatus = disk.health_status || "Unknown";
  const operationalStatus = Array.isArray(disk.operational_status)
    ? disk.operational_status.join(", ")
    : "Unavailable";

  const statusClass = getSmartStatusClass(healthStatus);

  card.innerHTML = `
        <div class="smart-disk-card-header">
            <div>
                <span class="smart-disk-label">Physical Drive ${index + 1}</span>
                <h3 class="smart-disk-name"></h3>
                <p class="smart-disk-model"></p>
            </div>

            <span class="smart-health-badge ${statusClass}"></span>
        </div>

        <div class="smart-disk-details">
            <div class="smart-detail-item">
                <span>Media Type</span>
                <strong class="smart-media-type"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Bus Type</span>
                <strong class="smart-bus-type"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Capacity</span>
                <strong class="smart-capacity"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Operational Status</span>
                <strong class="smart-operational-status"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Temperature</span>
                <strong class="smart-temperature"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Power-on Hours</span>
                <strong class="smart-power-hours"></strong>
            </div>

            <div class="smart-detail-item">
                <span>SSD Wear</span>
                <strong class="smart-wear"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Uncorrected Read Errors</span>
                <strong class="smart-read-errors"></strong>
            </div>

            <div class="smart-detail-item">
                <span>Uncorrected Write Errors</span>
                <strong class="smart-write-errors"></strong>
            </div>
        </div>

        <p class="smart-reliability-message"></p>
    `;

  card.querySelector(".smart-disk-name").textContent =
    disk.name || "Unknown Drive";

  card.querySelector(".smart-disk-model").textContent =
    disk.model || "Model unavailable";

  card.querySelector(".smart-health-badge").textContent = healthStatus;

  card.querySelector(".smart-media-type").textContent =
    disk.media_type || "Unknown";

  card.querySelector(".smart-bus-type").textContent =
    disk.bus_type || "Unknown";

  card.querySelector(".smart-capacity").textContent = formatDiskSize(
    disk.size_bytes,
  );

  card.querySelector(".smart-operational-status").textContent =
    operationalStatus;

  card.querySelector(".smart-temperature").textContent = formatSmartValue(
    disk.temperature_c,
    " °C",
  );

  card.querySelector(".smart-power-hours").textContent = formatSmartValue(
    disk.power_on_hours,
    " hours",
  );

  card.querySelector(".smart-wear").textContent = formatSmartValue(
    disk.wear,
    "%",
  );

  card.querySelector(".smart-read-errors").textContent = formatSmartValue(
    disk.read_errors_uncorrected,
  );

  card.querySelector(".smart-write-errors").textContent = formatSmartValue(
    disk.write_errors_uncorrected,
  );

  card.querySelector(".smart-reliability-message").textContent =
    disk.reliability_available
      ? "Reliability counters are available from Windows."
      : "Additional SMART reliability counters are not exposed by Windows or this storage device.";

  return card;
}

async function loadSmartDiskHealth() {
  smartDiskError.textContent = "";
  smartDiskMessage.textContent = "Retrieving physical disk information...";

  try {
    const response = await fetch("/api/disk/smart");

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    smartDiskContainer.innerHTML = "";

    if (!data.success) {
      smartDiskMessage.textContent =
        data.message || "Unable to retrieve disk health information.";

      return;
    }

    if (!data.supported || !data.disks || data.disks.length === 0) {
      smartDiskMessage.textContent =
        data.message || "Physical disk health information is unavailable.";

      return;
    }

    smartDiskMessage.textContent = `${data.disks.length} physical drive(s) detected.`;

    data.disks.forEach((disk, index) => {
      smartDiskContainer.appendChild(createSmartDiskCard(disk, index));
    });
  } catch (error) {
    console.error("SMART disk health error:", error);

    smartDiskMessage.textContent =
      "Unable to retrieve physical disk information.";

    smartDiskError.textContent = `Failed to load SMART disk health: ${error.message}`;
  }
}

function initializeSmartDiskHealth() {
  if (!smartDiskContainer || !smartDiskRefreshButton) {
    return;
  }

  smartDiskRefreshButton.addEventListener("click", loadSmartDiskHealth);

  loadSmartDiskHealth();

  setInterval(() => {
    const diskPage = document.getElementById("disk-page");

    if (diskPage && !diskPage.hidden) {
      loadSmartDiskHealth();
    }
  }, 60000);
}

initializeSmartDiskHealth();
