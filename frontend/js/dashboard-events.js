let selectedWindowsEvent = null;
let eventsFetching = false;

async function fetchWindowsEvents() {
  if (eventsFetching) return;

  eventsFetching = true;

  const tableBody = document.getElementById("events-table-body");

  try {
    const logName = document.getElementById("events-log-filter").value;

    const eventType = document.getElementById("events-type-filter").value;

    const limit = document.getElementById("events-limit-filter").value;

    const params = new URLSearchParams({
      log_name: logName,
      event_type: eventType,
      limit: limit,
    });

    const response = await fetch(`${API_BASE_URL}/api/events?${params}`);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || "Failed to retrieve Windows events.");
    }

    const data = await response.json();

    windowsEvents = data.events || [];

    updateEventSummary();
    renderWindowsEvents();

    document.getElementById("events-last-updated").textContent =
      `Last updated: ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    console.error("Windows event monitoring error:", error);

    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="events-empty">
          ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    paginateTable("events-table-body");
  } finally {
    eventsFetching = false;
  }
}

function updateEventSummary() {
  const errors = windowsEvents.filter(
    (event) => event.event_type === "Error",
  ).length;

  const warnings = windowsEvents.filter(
    (event) => event.event_type === "Warning",
  ).length;

  const information = windowsEvents.filter(
    (event) => event.event_type === "Information",
  ).length;

  document.getElementById("events-total").textContent = windowsEvents.length;
  document.getElementById("events-errors").textContent = errors;
  document.getElementById("events-warnings").textContent = warnings;
  document.getElementById("events-information").textContent = information;
}

function renderWindowsEvents() {
  const tableBody = document.getElementById("events-table-body");

  const search = document
    .getElementById("events-search")
    .value.toLowerCase()
    .trim();

  const filteredEvents = windowsEvents.filter((event) => {
    const searchableText = [
      event.event_id,
      event.source,
      event.event_type,
      event.description,
      event.computer,
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(search);
  });

  document.getElementById("events-count").textContent =
    `${filteredEvents.length} of ${windowsEvents.length} events`;

  if (filteredEvents.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="events-empty">
          No matching events found.
        </td>
      </tr>
    `;
    paginateTable("events-table-body");
    return;
  }

  tableBody.innerHTML = filteredEvents
    .map((event, index) => {
      const levelClass =
        {
          Error: "event-level-error",
          Warning: "event-level-warning",
          Information: "event-level-information",
        }[event.event_type] || "event-level-other";

      return `
        <tr
          class="event-row ${
            selectedWindowsEvent?.record_id === event.record_id
              ? "selected"
              : ""
          }"
          data-event-index="${index}"
          tabindex="0"
          role="button"
          aria-label="View details for event ${escapeHtml(event.event_id)}"
        >
          <td>
            <span class="event-level ${levelClass}">
              ${escapeHtml(event.event_type)}
            </span>
          </td>

          <td>${escapeHtml(event.event_id)}</td>

          <td>${escapeHtml(event.source)}</td>

          <td>${escapeHtml(event.timestamp)}</td>

          <td>${escapeHtml(event.computer)}</td>
        </tr>
      `;
    })
    .join("");

  tableBody.querySelectorAll(".event-row").forEach((row) => {
    const openDetails = () => {
      const eventIndex = Number(row.dataset.eventIndex);
      const event = filteredEvents[eventIndex];

      if (!event) return;

      selectedWindowsEvent = event;

      renderEventDetails(event);
      renderWindowsEvents();
      openEventDetailsDrawer();
    };

    row.addEventListener("click", openDetails);

    row.addEventListener("keydown", (keyboardEvent) => {
      if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
        keyboardEvent.preventDefault();
        openDetails();
      }
    });
  });

  paginateTable("events-table-body");
}

function renderEventDetails(event) {
  const container = document.getElementById("event-details-content");

  if (!event) {
    container.innerHTML = '<p class="events-empty">No event selected.</p>';

    return;
  }

  container.innerHTML = `
    <div class="event-detail-grid">

      <div class="event-detail-item">
        <span>Event ID</span>
        <strong>${escapeHtml(event.event_id)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Record ID</span>
        <strong>${escapeHtml(event.record_id)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Source</span>
        <strong>${escapeHtml(event.source)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Event Type</span>
        <strong>${escapeHtml(event.event_type)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Timestamp</span>
        <strong>${escapeHtml(event.timestamp)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Computer</span>
        <strong>${escapeHtml(event.computer)}</strong>
      </div>

      <div class="event-detail-item">
        <span>Category</span>
        <strong>${escapeHtml(event.category)}</strong>
      </div>

      <div class="event-detail-item event-description">
        <span>Description</span>
        <pre>${escapeHtml(event.description || "No description available.")}</pre>
      </div>

    </div>
  `;
}

function openEventDetailsDrawer() {
  const drawer = document.getElementById("event-details-drawer");
  const overlay = document.getElementById("event-details-overlay");

  drawer.classList.add("active");
  overlay.classList.add("active");

  document.body.style.overflow = "hidden";
}

function closeEventDetailsDrawer() {
  const drawer = document.getElementById("event-details-drawer");
  const overlay = document.getElementById("event-details-overlay");

  drawer.classList.remove("active");
  overlay.classList.remove("active");

  document.body.style.overflow = "";
}
