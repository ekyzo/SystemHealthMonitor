// Manual refresh
document
  .getElementById("refresh-button")
  .addEventListener("click", fetchSystemMetrics);

// Pause / Resume automatic monitoring
document
  .getElementById("monitoring-toggle")
  .addEventListener("click", function () {
    monitoringPaused = !monitoringPaused;

    this.textContent = monitoringPaused
      ? "Resume Monitoring"
      : "Pause Monitoring";

    setConnectionStatus(
      monitoringPaused ? "Monitoring paused" : "Connected",
      monitoringPaused ? "offline" : "online",
    );
  });

// Chart time range selection
document.querySelectorAll(".range-button").forEach((button) => {
  button.addEventListener("click", function () {
    selectedRangeMinutes = Number(this.dataset.range);

    document.querySelectorAll(".range-button").forEach((item) => {
      item.classList.remove("active");
    });

    this.classList.add("active");

    renderCharts();
  });
});

// Process search
document
  .getElementById("process-search")
  .addEventListener("input", renderProcesses);

// Manual process refresh
document
  .getElementById("process-refresh")
  .addEventListener("click", fetchProcesses);

// Process sorting
document.querySelectorAll(".sort-button").forEach((button) => {
  button.addEventListener("click", function () {
    const field = this.dataset.sort;

    if (currentSort.field === field) {
      currentSort.direction = currentSort.direction === "asc" ? "desc" : "asc";
    } else {
      currentSort.field = field;
      currentSort.direction = "desc";
    }

    renderProcesses();
  });
});

// Page navigation
document.querySelectorAll(".nav-item").forEach((link) => {
  link.addEventListener("click", function (event) {
    event.preventDefault();

    const selectedPage = this.dataset.page;
    localStorage.setItem("systemHealthMonitor_activePage", selectedPage);
    const targetPage = document.getElementById(`${selectedPage}-page`);

    if (!targetPage) return;

    document.querySelectorAll(".nav-item").forEach((item) => {
      item.classList.remove("active");
      item.removeAttribute("aria-current");
    });

    this.classList.add("active");
    this.setAttribute("aria-current", "page");

    document.querySelectorAll(".page-section").forEach((page) => {
      page.hidden = true;
    });

    targetPage.hidden = false;

    if (selectedPage === "processes") {
      fetchProcesses();
      fetchProcessNetworkUsage();
    }

    if (selectedPage === "network") {
      fetchNetworkMetrics();
      fetchNetworkConfiguration();
    }

    if (selectedPage === "services") {
      fetchWindowsServices();
    }

    if (selectedPage === "events") {
      fetchWindowsEvents();
    }

    if (selectedPage === "disk") {
      fetchDiskMetrics();
    }

    if (selectedPage === "hardware") {
      fetchHardwareMetrics();
    }

    if (selectedPage === "startup") {
      fetchStartupApplications();
    }

    if (selectedPage === "diagnostics") {
      fetchSystemDiagnostics();
    }

    if (selectedPage === "history") {
      fetchHistoricalPerformance();
    }

    if (selectedPage === "alerts") {
      fetchSystemAlerts();
    }

    if (selectedPage === "database") {
      loadDatabaseStatistics();
      loadDatabaseGrowth(
        Number(document.getElementById("database-growth-range").value),
      );
      loadDatabaseMaintenanceHistory();
    }
  });
  const savedPage =
    localStorage.getItem("systemHealthMonitor_activePage") || "dashboard";

  const savedNavItem = document.querySelector(
    `.nav-item[data-page="${savedPage}"]`,
  );

  if (savedNavItem) {
    savedNavItem.click();
  } else {
    document.querySelector('.nav-item[data-page="dashboard"]')?.click();
  }
});

document.querySelectorAll(".summary-card").forEach((card) => {
  card.addEventListener("click", () => {
    const selectedLevel = card.dataset.resourceLevel;

    selectedResourceLevel =
      selectedResourceLevel === selectedLevel ? null : selectedLevel;

    document.querySelectorAll(".summary-card").forEach((item) => {
      item.classList.toggle(
        "active",
        item.dataset.resourceLevel === selectedResourceLevel,
      );
    });

    renderProcesses();
  });
});

document.getElementById("process-list").addEventListener("click", (event) => {
  const row = event.target.closest(".process-row");

  if (!row) return;

  const pid = Number(row.dataset.pid);

  const process = allProcesses.find((item) => item.pid === pid);

  if (process) {
    showProcessDetails(process);
  }
});

document
  .getElementById("process-network-refresh")
  .addEventListener("click", fetchProcessNetworkUsage);

document
  .getElementById("process-network-search")
  .addEventListener("input", renderProcessNetworkUsage);

// Close button
document
  .getElementById("close-process-modal")
  .addEventListener("click", closeProcessDetails);

// Close when clicking outside the modal
document.getElementById("process-modal").addEventListener("click", (event) => {
  if (event.target.id === "process-modal") {
    closeProcessDetails();
  }
});

// Close using Escape key
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeProcessDetails();
  }
});

// Activity filters
document.querySelectorAll(".activity-filter").forEach((button) => {
  button.addEventListener("click", function () {
    selectedActivityFilter = this.dataset.filter;

    document.querySelectorAll(".activity-filter").forEach((item) => {
      item.classList.remove("active");
    });

    this.classList.add("active");

    renderProcessActivity();
  });
});

// Clear activity history
document.getElementById("clear-activity").addEventListener("click", () => {
  processActivity = [];
  renderProcessActivity();
});

// Network interface filter
document
  .getElementById("network-interface-filter")
  .addEventListener("change", () => {
    renderNetworkInterfaces(cachedNetworkInterfaces);
  });

// Manual network refresh
document.getElementById("network-refresh-btn").addEventListener("click", () => {
  fetchNetworkMetrics();
});

document
  .getElementById("network-diagnostics-btn")
  .addEventListener("click", runNetworkDiagnostics);

document
  .getElementById("network-config-refresh")
  .addEventListener("click", fetchNetworkConfiguration);

// Time range selector
document
  .getElementById("network-history-range")
  .addEventListener("change", (event) => {
    networkHistoryRangeMinutes = Number(event.target.value);
    updateNetworkHistoryChart();
  });

document
  .getElementById("network-session-reset")
  .addEventListener("click", resetNetworkSession);

document
  .getElementById("network-history-interface")
  .addEventListener("change", (event) => {
    selectedNetworkInterface = event.target.value;

    updateNetworkHistoryChart();
  });

document
  .getElementById("network-history-export")
  .addEventListener("click", exportNetworkHistoryCSV);

document.getElementById("network-alert-clear").addEventListener("click", () => {
  networkAlerts = [];
  renderNetworkAlerts();
});

document
  .getElementById("network-alerts-enabled")
  .addEventListener("change", (event) => {
    document.getElementById("network-alert-status").textContent = event.target
      .checked
      ? "Alerts are enabled. Monitoring network traffic."
      : "Network usage alerts are disabled.";
  });

document
  .getElementById("event-details-close")
  .addEventListener("click", closeEventDetailsDrawer);

document
  .getElementById("event-details-overlay")
  .addEventListener("click", closeEventDetailsDrawer);

document
  .getElementById("service-details-close")
  .addEventListener("click", closeServiceDetailsDrawer);

document
  .getElementById("service-details-overlay")
  .addEventListener("click", closeServiceDetailsDrawer);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeEventDetailsDrawer();
    closeServiceDetailsDrawer();
  } else {
    trapServiceDetailsFocus(event);
  }
});

document
  .getElementById("services-refresh-btn")
  .addEventListener("click", fetchWindowsServices);

document
  .getElementById("services-search")
  .addEventListener("input", renderWindowsServices);

document
  .getElementById("services-status-filter")
  .addEventListener("change", renderWindowsServices);

document
  .getElementById("services-startup-filter")
  .addEventListener("change", renderWindowsServices);

document
  .getElementById("events-refresh-btn")
  .addEventListener("click", fetchWindowsEvents);

document.getElementById("events-log-filter").addEventListener("change", () => {
  selectedWindowsEvent = null;
  renderEventDetails(null);
  fetchWindowsEvents();
});

document.getElementById("events-type-filter").addEventListener("change", () => {
  selectedWindowsEvent = null;
  renderEventDetails(null);
  fetchWindowsEvents();
});

document
  .getElementById("events-limit-filter")
  .addEventListener("change", () => {
    selectedWindowsEvent = null;
    renderEventDetails(null);
    fetchWindowsEvents();
  });

document
  .getElementById("events-search")
  .addEventListener("input", renderWindowsEvents);

document
  .getElementById("disk-refresh-btn")
  .addEventListener("click", fetchDiskMetrics);

document
  .getElementById("hardware-refresh-btn")
  .addEventListener("click", fetchHardwareMetrics);

// Historical dashboard controls
document
  .getElementById("history-range")
  .addEventListener("change", fetchHistoricalPerformance);

document
  .getElementById("history-refresh-btn")
  .addEventListener("click", fetchHistoricalPerformance);

// Filter events
document
  .getElementById("alerts-status-filter")
  .addEventListener("change", fetchSystemAlerts);

document
  .getElementById("alerts-severity-filter")
  .addEventListener("change", fetchSystemAlerts);

document
  .getElementById("alerts-limit-filter")
  .addEventListener("change", fetchSystemAlerts);

// Refresh button
document
  .getElementById("alerts-refresh-btn")
  .addEventListener("click", fetchSystemAlerts);

// ==========================================
// INTERVAL
// ==========================================

let dashboardIntervals = [];

async function initializeDashboardMonitoring() {
  await loadRuntimeConfiguration();

  // Restore historical chart data before starting live monitoring.
  await loadDashboardChartHistory();
  await loadNetworkHistory();
  await loadDiskHistory();

  const intervalMilliseconds =
    runtimeConfiguration.metrics_interval_seconds * 1000;

  // Initial live data collection
  fetchSystemMetrics();

  // Main dashboard monitoring
  dashboardIntervals.push(
    setInterval(() => {
      if (!monitoringPaused) {
        fetchSystemMetrics();
      }
    }, intervalMilliseconds),
  );

  // Process network monitoring
  dashboardIntervals.push(
    setInterval(() => {
      const processesPage = document.getElementById("processes-page");

      if (!monitoringPaused && !processesPage.hidden) {
        fetchProcessNetworkUsage();
      }
    }, 5000),
  );

  // Network monitoring
  dashboardIntervals.push(
    setInterval(() => {
      const networkPage = document.getElementById("network-page");

      if (!monitoringPaused && !networkPage.hidden) {
        fetchNetworkMetrics();
      }
    }, intervalMilliseconds),
  );

  // Disk monitoring
  dashboardIntervals.push(
    setInterval(() => {
      const diskPage = document.getElementById("disk-page");

      if (diskPage && !diskPage.hidden && !monitoringPaused) {
        fetchDiskMetrics();
      }
    }, intervalMilliseconds),
  );
}

initializeDashboardMonitoring();
