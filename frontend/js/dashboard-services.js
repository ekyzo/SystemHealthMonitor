let servicesFetching = false;
let windowsServices = [];
let selectedWindowsService = null;

async function fetchWindowsServices() {
  if (servicesFetching) return;

  servicesFetching = true;

  const tableBody = document.getElementById("services-table-body");

  try {
    const response = await fetch(`${API_BASE_URL}/api/services`);

    if (!response.ok) {
      throw new Error("Unable to retrieve Windows services.");
    }

    const data = await response.json();

    windowsServices = data.services || [];

    updateServiceSummary();
    renderWindowsServices();

    if (selectedWindowsService) {
      const updatedService = windowsServices.find(
        (service) => service.name === selectedWindowsService.name,
      );

      if (updatedService) {
        selectedWindowsService = updatedService;
        renderServiceDetails(updatedService);
      } else {
        selectedWindowsService = null;
        renderServiceDetails(null);
        closeServiceDetailsDrawer();
      }
    }

    document.getElementById("services-last-updated").textContent =
      `Last updated: ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    console.error("Windows services error:", error);

    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="services-empty">
          Unable to load Windows services.
        </td>
      </tr>
    `;
    paginateTable("services-table-body");
  } finally {
    servicesFetching = false;
  }
}

function updateServiceSummary() {
  const running = windowsServices.filter(
    (service) => service.status === "running",
  ).length;

  const stopped = windowsServices.filter(
    (service) => service.status === "stopped",
  ).length;

  document.getElementById("services-total").textContent =
    windowsServices.length;

  document.getElementById("services-running").textContent = running;

  document.getElementById("services-stopped").textContent = stopped;

  document.getElementById("services-other").textContent =
    windowsServices.length - running - stopped;
}

function renderWindowsServices() {
  const tableBody = document.getElementById("services-table-body");

  const search = document
    .getElementById("services-search")
    .value.toLowerCase()
    .trim();

  const statusFilter = document.getElementById("services-status-filter").value;

  const startupFilter = document.getElementById(
    "services-startup-filter",
  ).value;

  const filteredServices = windowsServices.filter((service) => {
    const matchesSearch =
      (service.name || "").toLowerCase().includes(search) ||
      (service.display_name || "").toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "all" ||
      service.status === statusFilter ||
      (statusFilter === "other" &&
        !["running", "stopped"].includes(service.status));

    const matchesStartup =
      startupFilter === "all" || service.startup_type === startupFilter;

    return matchesSearch && matchesStatus && matchesStartup;
  });

  document.getElementById("services-count").textContent =
    `${filteredServices.length} of ${windowsServices.length} services`;

  if (filteredServices.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="services-empty">
          No matching services found.
        </td>
      </tr>
    `;
    paginateTable("services-table-body");
    return;
  }

  tableBody.innerHTML = filteredServices
    .map((service) => {
      const statusClass =
        service.status === "running"
          ? "service-status-running"
          : service.status === "stopped"
            ? "service-status-stopped"
            : "service-status-other";

      const action = service.status === "running" ? "stop" : "start";

      const actionLabel = action === "stop" ? "Stop" : "Start";

      return `
      <tr class="service-row ${
        selectedWindowsService?.name === service.name ? "selected" : ""
      }" data-service-name="${escapeHtml(service.name)}" tabindex="0"
          aria-haspopup="dialog"
          aria-label="View details for service ${escapeHtml(
            service.display_name || service.name,
          )}">

        <td>
          <strong>${escapeHtml(service.display_name || service.name)}</strong>
        </td>

        <td>${escapeHtml(service.name)}</td>

        <td>
          <span class="service-status ${statusClass}">
            ${escapeHtml(service.status || "Unknown")}
          </span>
        </td>

        <td>${escapeHtml(service.startup_type || "Unknown")}</td>

        <td>${service.pid ?? "--"}</td>

        <td>
          <button
            type="button"
            class="service-details-btn"
            aria-label="View details for ${escapeHtml(
              service.display_name || service.name,
            )}"
          >
            View
          </button>
          <button
            type="button"
            class="service-action-btn"
            data-action="${action}"
            data-service-name="${escapeHtml(service.name)}"
            ${["running", "stopped"].includes(service.status) ? "" : "disabled"}
          >
            ${actionLabel}
          </button>
        </td>

      </tr>
    `;
    })
    .join("");

  tableBody.querySelectorAll(".service-row").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;

      openServiceDetails(row.dataset.serviceName);
    });

    row.addEventListener("keydown", (event) => {
      if (
        (event.key === "Enter" || event.key === " ") &&
        !event.target.closest("button")
      ) {
        event.preventDefault();
        openServiceDetails(row.dataset.serviceName);
      }
    });
  });

  tableBody.querySelectorAll(".service-details-btn").forEach((button) => {
    button.addEventListener("click", () => {
      openServiceDetails(button.closest(".service-row").dataset.serviceName);
    });
  });

  tableBody.querySelectorAll(".service-action-btn").forEach((button) => {
    button.addEventListener("click", () => {
      controlWindowsService(button.dataset.serviceName, button.dataset.action);
    });
  });

  paginateTable("services-table-body");
}

function renderServiceDetails(service) {
  const container = document.getElementById("service-details-content");

  if (!service) {
    container.innerHTML = '<p class="services-empty">No service selected.</p>';
    return;
  }

  container.innerHTML = `
    <div class="service-detail-grid">

      <div class="service-detail-item">
        <span>Display Name</span>
        <strong>${escapeHtml(service.display_name || "--")}</strong>
      </div>

      <div class="service-detail-item">
        <span>Service Name</span>
        <strong>${escapeHtml(service.name || "--")}</strong>
      </div>

      <div class="service-detail-item">
        <span>Status</span>
        <strong>${escapeHtml(service.status || "--")}</strong>
      </div>

      <div class="service-detail-item">
        <span>Startup Type</span>
        <strong>${escapeHtml(service.startup_type || "--")}</strong>
      </div>

      <div class="service-detail-item">
        <span>Process ID</span>
        <strong>${service.pid ?? "--"}</strong>
      </div>

      <div class="service-detail-item">
        <span>Run As</span>
        <strong>${escapeHtml(service.username || "--")}</strong>
      </div>

      <div class="service-detail-item service-binary-path">
        <span>Executable Path</span>
        <strong>${escapeHtml(service.binary_path || "--")}</strong>
      </div>

    </div>
  `;
}

function openServiceDetails(serviceName) {
  const service = windowsServices.find((item) => item.name === serviceName);

  if (!service) return;

  selectedWindowsService = service;
  renderServiceDetails(service);
  renderWindowsServices();

  const drawer = document.getElementById("service-details-drawer");
  const overlay = document.getElementById("service-details-overlay");

  drawer.classList.add("active");
  drawer.setAttribute("aria-hidden", "false");
  overlay.classList.add("active");
  overlay.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  document.getElementById("service-details-close").focus();
}

function closeServiceDetailsDrawer() {
  const drawer = document.getElementById("service-details-drawer");
  const overlay = document.getElementById("service-details-overlay");
  const wasOpen = drawer.classList.contains("active");

  drawer.classList.remove("active");
  drawer.setAttribute("aria-hidden", "true");
  overlay.classList.remove("active");
  overlay.setAttribute("aria-hidden", "true");

  if (!wasOpen) return;

  document.body.style.overflow = "";

  if (selectedWindowsService) {
    const selectedRow = [...document.querySelectorAll(".service-row")].find(
      (row) => row.dataset.serviceName === selectedWindowsService.name,
    );
    selectedRow?.focus();
  }
}

function trapServiceDetailsFocus(event) {
  const drawer = document.getElementById("service-details-drawer");

  if (event.key !== "Tab" || !drawer.classList.contains("active")) return;

  const focusableElements = drawer.querySelectorAll(
    'button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
  );
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

async function controlWindowsService(serviceName, action) {
  const confirmed = confirm(
    `Are you sure you want to ${action} the service "${serviceName}"?`,
  );

  if (!confirmed) return;

  const message = document.getElementById("services-message");

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/services/${encodeURIComponent(serviceName)}/action`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
        }),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.detail || "Service operation failed.");
    }

    message.hidden = false;
    message.className = "services-message success";
    message.textContent = result.message;

    setTimeout(fetchWindowsServices, 1500);
  } catch (error) {
    message.hidden = false;
    message.className = "services-message error";
    message.textContent = error.message;
  }
}
