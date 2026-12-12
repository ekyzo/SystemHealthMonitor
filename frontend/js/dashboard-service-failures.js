const serviceFailureRefreshButton = document.getElementById(
  "service-failure-refresh",
);

const serviceFailureFilter = document.getElementById("service-failure-filter");

const serviceFailureSearch = document.getElementById("service-failure-search");

const serviceFailureTableBody = document.getElementById(
  "service-failure-table-body",
);

const serviceFailureError = document.getElementById("service-failure-error");

let serviceFailureEvents = [];

function formatServiceEventTimestamp(timestamp) {
  if (!timestamp) {
    return "Unavailable";
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Invalid timestamp";
  }

  return date.toLocaleString();
}

function updateServiceFailureSummary(events) {
  const stoppedCount = events.filter(
    (event) => event.event_type === "STOPPED",
  ).length;

  const recoveredCount = events.filter(
    (event) => event.event_type === "RECOVERED",
  ).length;

  document.getElementById("service-failure-total").textContent = events.length;

  document.getElementById("service-failure-stopped").textContent = stoppedCount;

  document.getElementById("service-failure-recovered").textContent =
    recoveredCount;
}

function createServiceFailureRow(event) {
  const row = document.createElement("tr");

  const serviceCell = document.createElement("td");
  serviceCell.textContent =
    event.display_name || event.service_name || "Unknown";
  serviceCell.className = "service-failure-name";

  const eventCell = document.createElement("td");
  const eventBadge = document.createElement("span");

  eventBadge.className =
    event.event_type === "STOPPED"
      ? "service-event-badge service-event-stopped"
      : "service-event-badge service-event-recovered";

  eventBadge.textContent =
    event.event_type === "STOPPED" ? "Stopped" : "Recovered";
  eventCell.appendChild(eventBadge);

  const previousCell = document.createElement("td");
  previousCell.appendChild(
    createServiceFailureStatus(event.previous_status || "Unknown"),
  );

  const currentCell = document.createElement("td");
  currentCell.appendChild(
    createServiceFailureStatus(event.current_status || "Unknown"),
  );

  const timestampCell = document.createElement("td");
  timestampCell.textContent = formatServiceEventTimestamp(event.timestamp);
  timestampCell.className = "service-failure-timestamp";

  row.append(serviceCell, eventCell, previousCell, currentCell, timestampCell);

  return row;
}

function createServiceFailureStatus(status) {
  const badge = document.createElement("span");
  const normalizedStatus = status.toLowerCase();
  const statusClass = ["running", "stopped", "start_pending", "stop_pending"]
    .includes(normalizedStatus)
    ? normalizedStatus
    : "unknown";

  badge.className = `service-failure-status service-failure-status-${statusClass}`;
  badge.textContent = status.replace(/_/g, " ");

  return badge;
}

function renderServiceFailureEvents() {
  const filter = serviceFailureFilter.value;
  const search = serviceFailureSearch.value.trim().toLowerCase();

  let filteredEvents = serviceFailureEvents;

  if (filter !== "all") {
    filteredEvents = filteredEvents.filter(
      (event) => event.event_type === filter,
    );
  }

  if (search) {
    filteredEvents = filteredEvents.filter((event) => {
      const serviceName =
        `${event.service_name || ""} ${event.display_name || ""}`.toLowerCase();

      return serviceName.includes(search);
    });
  }

  serviceFailureTableBody.innerHTML = "";

  if (filteredEvents.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 5;
    cell.textContent = "No matching service events found.";

    row.appendChild(cell);
    serviceFailureTableBody.appendChild(row);
  } else {
    filteredEvents.forEach((event) => {
      serviceFailureTableBody.appendChild(createServiceFailureRow(event));
    });
  }

  document.getElementById("service-failure-count").textContent =
    `Showing ${filteredEvents.length} of ${serviceFailureEvents.length} events`;
  paginateTable("service-failure-table-body");
}

async function loadServiceFailureHistory() {
  serviceFailureError.textContent = "";

  try {
    const response = await fetch("/api/services/events?limit=500");

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error("Unable to retrieve service event history.");
    }

    serviceFailureEvents = data.events || [];

    updateServiceFailureSummary(serviceFailureEvents);
    renderServiceFailureEvents();
  } catch (error) {
    console.error("Service failure history error:", error);

    serviceFailureError.textContent = `Failed to load service history: ${error.message}`;
  }
}

function initializeServiceFailureDashboard() {
  if (
    !serviceFailureRefreshButton ||
    !serviceFailureFilter ||
    !serviceFailureSearch ||
    !serviceFailureTableBody
  ) {
    return;
  }

  serviceFailureRefreshButton.addEventListener(
    "click",
    loadServiceFailureHistory,
  );

  serviceFailureFilter.addEventListener("change", renderServiceFailureEvents);

  serviceFailureSearch.addEventListener("input", renderServiceFailureEvents);

  loadServiceFailureHistory();

  setInterval(() => {
    const servicesPage = document.getElementById("services-page");

    if (servicesPage && !servicesPage.hidden) {
      loadServiceFailureHistory();
    }
  }, 60000);
}

initializeServiceFailureDashboard();
