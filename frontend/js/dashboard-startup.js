// ==========================================
// STARTUP APPLICATIONS
// ==========================================

let startupApplications = [];
let startupFetching = false;

async function fetchStartupApplications() {
  if (startupFetching) return;

  startupFetching = true;

  const tableBody = document.getElementById("startup-table-body");
  const message = document.getElementById("startup-message");

  try {
    const response = await fetch(`${API_BASE_URL}/api/startup`);

    if (!response.ok) {
      throw new Error("Failed to retrieve startup applications.");
    }

    const data = await response.json();

    startupApplications = data.items || [];

    updateStartupSummary(data);
    renderStartupApplications();

    message.textContent = "Startup applications loaded successfully.";
    message.className = "status-message success";
  } catch (error) {
    console.error("Startup applications error:", error);

    tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    Unable to load startup applications.
                </td>
            </tr>
        `;
    paginateTable("startup-table-body");

    message.textContent = error.message;
    message.className = "status-message error";
  } finally {
    startupFetching = false;
  }
}

function updateStartupSummary(data) {
  const items = data.items || [];

  document.getElementById("startup-total").textContent =
    data.total ?? items.length;

  document.getElementById("startup-registry").textContent = items.filter(
    (item) => item.source.startsWith("Registry"),
  ).length;

  document.getElementById("startup-folder").textContent = items.filter(
    (item) => item.source === "Startup Folder",
  ).length;

  document.getElementById("startup-all-users").textContent = items.filter(
    (item) => item.scope === "All Users",
  ).length;

  document.getElementById("startup-count").textContent =
    `${items.length} entries`;
}

function renderStartupApplications() {
  const tableBody = document.getElementById("startup-table-body");

  const search = document
    .getElementById("startup-search")
    .value.toLowerCase()
    .trim();

  const sourceFilter = document.getElementById("startup-source-filter").value;
  const scopeFilter = document.getElementById("startup-scope-filter").value;

  const filteredItems = startupApplications.filter((item) => {
    const matchesSearch = [
      item.name,
      item.command,
      item.location,
      item.source,
      item.scope,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(search),
    );

    const matchesSource =
      sourceFilter === "all" || item.source === sourceFilter;

    const matchesScope = scopeFilter === "all" || item.scope === scopeFilter;

    return matchesSearch && matchesSource && matchesScope;
  });

  if (filteredItems.length === 0) {
    tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-state">
                    No matching startup applications found.
                </td>
            </tr>
        `;
    paginateTable("startup-table-body");
    return;
  }

  tableBody.innerHTML = filteredItems
    .map(
      (item) => `

        <tr>
            <td>
                <div class="startup-app-name">
                    ${escapeHtml(item.name)}
                </div>
            </td>

            <td>
                <span class="startup-scope-badge">
                    ${escapeHtml(item.scope)}
                </span>
            </td>

            <td>
                <span class="startup-source-badge">
                    ${escapeHtml(item.source)}
                </span>
            </td>

            <td>
                <div class="startup-command" title="${escapeHtml(item.command)}">
                    ${escapeHtml(item.command)}
                </div>
            </td>

            <td>
                <div class="startup-location" title="${escapeHtml(item.location)}">
                    ${escapeHtml(item.location)}
                </div>
            </td>
        </tr>

    `,
    )
    .join("");

  document.getElementById("startup-count").textContent =
    `${filteredItems.length} of ${startupApplications.length} entries`;
  paginateTable("startup-table-body");
}

// Search and filters

document
  .getElementById("startup-search")
  .addEventListener("input", renderStartupApplications);

document
  .getElementById("startup-source-filter")
  .addEventListener("change", renderStartupApplications);

document
  .getElementById("startup-scope-filter")
  .addEventListener("change", renderStartupApplications);

// Refresh

document
  .getElementById("startup-refresh-btn")
  .addEventListener("click", fetchStartupApplications);
