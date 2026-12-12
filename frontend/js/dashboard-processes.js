
// ==========================================
// PROCESS MONITORING
// ==========================================

let allProcesses = [];
let previousProcessIds = new Set();
let processActivity = [];
let selectedActivityFilter = "all";

let selectedResourceLevel = null;

let currentSort = {
    field: "memory_mb",
    direction: "desc",
};

let processNetworkData = [];
let processNetworkFetching = false;

const RESOURCE_THRESHOLDS = {
    cpu: {
        high: 70,
        critical: 90,
    },
    memory: {
        high: 10,
        critical: 20,
    },
};

function getResourceLevel(value, thresholds) {
    if (value >= thresholds.critical) {
        return "critical";
    }

    if (value >= thresholds.high) {
        return "high";
    }

    return "normal";
}

function getProcessResourceLevel(process) {
    const cpu = Number(process.cpu_percent) || 0;
    const memory = Number(process.memory_percent) || 0;

    const cpuLevel = getResourceLevel(cpu, RESOURCE_THRESHOLDS.cpu);

    const memoryLevel = getResourceLevel(memory, RESOURCE_THRESHOLDS.memory);

    if (cpuLevel === "critical" || memoryLevel === "critical") {
        return "critical";
    }

    if (cpuLevel === "high" || memoryLevel === "high") {
        return "high";
    }

    return "normal";
}

let processFetching = false;

async function fetchProcesses() {
    if (processFetching) return;

    processFetching = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/processes`);

        if (!response.ok) {
            throw new Error("Unable to retrieve processes");
        }

        const newProcesses = await response.json();

        const currentProcessIds = new Set(
            newProcesses.map((process) => process.pid),
        );

        // Skip detection during the initial collection.
        if (previousProcessIds.size > 0) {
            // Detect newly started processes.
            newProcesses.forEach((process) => {
                if (!previousProcessIds.has(process.pid)) {
                    addProcessActivity("started", process);
                }
            });

            // Detect stopped processes.
            allProcesses.forEach((process) => {
                if (!currentProcessIds.has(process.pid)) {
                    addProcessActivity("stopped", process);
                }
            });
        }

        previousProcessIds = currentProcessIds;
        allProcesses = newProcesses;

        renderProcesses();

        document.getElementById("process-update-time").textContent =
            `Last updated: ${new Date().toLocaleTimeString()}`;
    } catch (error) {
        console.error("Process monitoring error:", error);

        document.getElementById("process-list").innerHTML =
            `<tr><td colspan="6">Unable to load processes.</td></tr>`;
        paginateTable("process-list");
    } finally {
        processFetching = false;
    }
}

async function fetchProcessNetworkUsage() {
    if (processNetworkFetching) return;

    processNetworkFetching = true;

    const tableBody = document.getElementById("process-network-table-body");

    try {
        const response = await fetch(`${API_BASE_URL}/api/processes/network`);

        if (!response.ok) {
            throw new Error("Failed to retrieve process network activity.");
        }

        const data = await response.json();

        processNetworkData = data.processes || [];

        renderProcessNetworkUsage();

        document.getElementById("process-network-last-updated").textContent =
            `Last updated: ${new Date().toLocaleTimeString()}`;
    } catch (error) {
        console.error("Process network monitoring error:", error);

        tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="process-network-empty">
          Unable to retrieve network activity.
        </td>
      </tr>
    `;
        paginateTable("process-network-table-body");
    } finally {
        processNetworkFetching = false;
    }
}

function renderProcessNetworkUsage() {
    const tableBody = document.getElementById("process-network-table-body");

    const searchValue = document
        .getElementById("process-network-search")
        .value.toLowerCase()
        .trim();

    const filteredProcesses = processNetworkData.filter((process) => {
        const searchableText = [
                process.name,
                process.pid,
                ...process.remote_addresses,
                ...process.statuses,
            ]
            .join(" ")
            .toLowerCase();

        return searchableText.includes(searchValue);
    });

    document.getElementById("process-network-count").textContent =
        `${filteredProcesses.length} of ${processNetworkData.length} applications`;

    if (filteredProcesses.length === 0) {
        tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="process-network-empty">
          No matching network connections found.
        </td>
      </tr>
    `;
        paginateTable("process-network-table-body");
        return;
    }

    tableBody.innerHTML = filteredProcesses
        .map((process) => {
            const statuses = process.statuses.length ?
                process.statuses
                .map(
                    (status) =>
                    `<span class="process-network-status">${escapeHtml(status)}</span>`,
                )
                .join(" ") :
                "Unknown";

            const addresses = process.remote_addresses.length ?
                process.remote_addresses
                .map(
                    (address) =>
                    `<div class="process-network-address">${escapeHtml(address)}</div>`,
                )
                .join("") :
                '<span class="process-network-muted">No remote address</span>';

            return `
      <tr>
        <td>
          <strong>${escapeHtml(process.name)}</strong>
        </td>

        <td>${escapeHtml(process.pid)}</td>

        <td>
          <span class="process-network-connection-count">
            ${Number(process.connections) || 0}
          </span>
        </td>

        <td>${statuses}</td>

        <td>${addresses}</td>
      </tr>
    `;
        })
        .join("");

    paginateTable("process-network-table-body");
}

function addProcessActivity(type, process) {
    const activity = {
        type: type,
        pid: process.pid,
        name: process.name,
        timestamp: new Date(),
    };

    processActivity.unshift(activity);

    if (processActivity.length > 50) {
        processActivity.pop();
    }

    console.log(
        `[Process ${type.toUpperCase()}] ${process.name} (PID: ${process.pid})`,
    );

    renderProcessActivity();
}

function renderProcessActivity() {
    const activityList = document.getElementById("process-activity-list");
    const activityCount = document.getElementById("activity-count");

    const filteredActivities = processActivity.filter((activity) => {
        return (
            selectedActivityFilter === "all" ||
            activity.type === selectedActivityFilter
        );
    });

    activityCount.textContent = `${filteredActivities.length} Events`;

    if (!filteredActivities.length) {
        activityList.innerHTML = `
            <div class="activity-empty">
                No matching activity found.
            </div>
        `;
        return;
    }

    activityList.innerHTML = filteredActivities
        .map((activity) => {
            const action = activity.type === "started" ? "Started" : "Stopped";

            const elapsedSeconds = Math.floor(
                (Date.now() - activity.timestamp.getTime()) / 1000,
            );

            let relativeTime;

            if (elapsedSeconds < 60) {
                relativeTime = "Just now";
            } else if (elapsedSeconds < 3600) {
                relativeTime = `${Math.floor(elapsedSeconds / 60)} minutes ago`;
            } else if (elapsedSeconds < 86400) {
                relativeTime = `${Math.floor(elapsedSeconds / 3600)} hours ago`;
            } else {
                relativeTime = `${Math.floor(elapsedSeconds / 86400)} days ago`;
            }

            return `
            <div class="activity-item">
                <div class="activity-info">
                    <span class="activity-indicator ${activity.type}"></span>

                    <div class="activity-details">
                        <span class="activity-name">
                            ${escapeHtml(activity.name)}
                        </span>

                        <span class="activity-description">
                            ${action} · PID: ${activity.pid}
                        </span>
                    </div>
                </div>

                <span class="activity-time" title="${activity.timestamp.toLocaleString()}">
                    ${relativeTime}
                </span>
            </div>
        `;
        })
        .join("");
}

function renderProcesses() {
    const searchValue = document
        .getElementById("process-search")
        .value.trim()
        .toLowerCase();

    const filteredProcesses = allProcesses.filter((process) => {
        const matchesSearch =
            process.name.toLowerCase().includes(searchValue) ||
            String(process.pid).includes(searchValue);

        const matchesResourceLevel =
            selectedResourceLevel === null ||
            getProcessResourceLevel(process) === selectedResourceLevel;

        return matchesSearch && matchesResourceLevel;
    });

    let normalCount = 0;
    let highCount = 0;
    let criticalCount = 0;

    allProcesses.forEach((process) => {
        const level = getProcessResourceLevel(process);

        if (level === "critical") {
            criticalCount++;
        } else if (level === "high") {
            highCount++;
        } else {
            normalCount++;
        }
    });

    document.getElementById("normal-process-count").textContent = normalCount;
    document.getElementById("high-process-count").textContent = highCount;
    document.getElementById("critical-process-count").textContent = criticalCount;

    filteredProcesses.sort((a, b) => {
        const field = currentSort.field;
        let comparison;

        if (typeof a[field] === "string") {
            comparison = a[field].localeCompare(b[field]);
        } else {
            comparison = a[field] - b[field];
        }

        return currentSort.direction === "asc" ? comparison : -comparison;
    });

    document.getElementById("process-count").textContent =
        filteredProcesses.length;

    const tableBody = document.getElementById("process-list");

    if (!filteredProcesses.length) {
        tableBody.innerHTML = `
        <tr>
            <td colspan="6">
                No processes found for the selected filter.
            </td>
        </tr>
    `;
        paginateTable("process-list");
        return;
    }

    tableBody.innerHTML = filteredProcesses
        .map((process) => {
            const cpu = Math.max(0, Number(process.cpu_percent) || 0);
            const memory = Math.max(0, Number(process.memory_mb) || 0);
            const memoryPercent = Math.max(0, Number(process.memory_percent) || 0);

            // CPU can exceed 100% on multi-core systems.
            // Cap the visual bar at 100% while keeping the actual value.
            const cpuBarWidth = Math.min(cpu, 100);
            const memoryBarWidth = Math.min(memoryPercent, 100);

            const cpuLevel = getResourceLevel(cpu, RESOURCE_THRESHOLDS.cpu);

            const memoryLevel = getResourceLevel(
                memoryPercent,
                RESOURCE_THRESHOLDS.memory,
            );

            return `
            <tr class="process-row" data-pid="${process.pid}">
                <td>${escapeHtml(process.name)}</td>
                <td>${process.pid}</td>
                <td>
                    <span class="process-status">
                        ${escapeHtml(process.status)}
                    </span>
                </td>

                <td>
                    <div class="resource-cell">
                        <span>${cpu.toFixed(2)}%</span>
                        <div class="resource-track">
                            <div
                                class="resource-fill cpu-fill ${cpuLevel}"
                                style="width: ${cpuBarWidth}%"
                            ></div>
                        </div>
                    </div>
                </td>

                <td>
                    <div class="resource-cell">
                        <span>${memory.toFixed(2)} MB</span>
                        <div class="resource-track">
                            <div
                                class="resource-fill memory-fill ${memoryLevel}"
                                style="width: ${memoryBarWidth}%"
                            ></div>
                        </div>
                    </div>
                </td>

                <td>${memoryPercent.toFixed(2)}%</td>
            </tr>
        `;
        })
        .join("");

    paginateTable("process-list");
}

function escapeHtml(value) {
    return String(value).replace(
        /[&<>"']/g,
        (character) =>
        ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;",
        })[character],
    );
}

function formatDuration(seconds) {
    const totalSeconds = Math.floor(seconds);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainingSeconds = totalSeconds % 60;

    return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`;
}

// Display process details
function showProcessDetails(process) {
    document.getElementById("detail-process-name").textContent = process.name;

    document.getElementById("detail-process-pid").textContent =
        `PID: ${process.pid}`;

    document.getElementById("detail-status").textContent = process.status;

    document.getElementById("detail-cpu").textContent =
        `${Number(process.cpu_percent).toFixed(2)}%`;

    document.getElementById("detail-memory").textContent =
        `${Number(process.memory_mb).toFixed(2)} MB`;

    document.getElementById("detail-memory-percent").textContent =
        `${Number(process.memory_percent).toFixed(2)}%`;

    document.getElementById("detail-running-time").textContent = formatDuration(
        process.running_seconds,
    );

    document.getElementById("detail-executable-path").textContent =
        process.executable_path || "Unavailable";

    document.getElementById("process-modal").hidden = false;
}

// Close process details
function closeProcessDetails() {
    document.getElementById("process-modal").hidden = true;
}
