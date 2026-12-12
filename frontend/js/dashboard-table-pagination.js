const tablePaginationStates = new Map();
const TABLE_PAGE_SIZES = [10, 25, 50, 100];

function getTablePaginationContainer(tableBody, state) {
  const tableWrapper = tableBody.closest(
    ".table-wrapper, .process-network-table-container, .services-table-container, .events-table-container, .table-container, .report-table-wrapper, .report-table-container",
  );
  const anchor = tableWrapper || tableBody.closest("table")?.parentElement;

  if (!anchor) return null;

  const parent = anchor.parentElement;
  let container = [...parent.children].find(
    (element) =>
      element.classList.contains("table-pagination") &&
      element.dataset.paginationFor === tableBody.id,
  );

  if (container) return container;

  container = document.createElement("nav");
  container.className = "table-pagination";
  container.dataset.paginationFor = tableBody.id;
  container.setAttribute(
    "aria-label",
    `${tableBody.closest("section")?.querySelector("h2, h3")?.textContent.trim() || "Table"} pagination`,
  );
  container.setAttribute("aria-controls", tableBody.id);

  const summary = document.createElement("span");
  summary.className = "table-pagination-summary";
  summary.setAttribute("aria-live", "polite");

  const controls = document.createElement("div");
  controls.className = "table-pagination-controls";

  const pageSizeLabel = document.createElement("label");
  pageSizeLabel.className = "table-pagination-page-size-label";
  pageSizeLabel.textContent = "Rows per page";

  const pageSizeSelect = document.createElement("select");
  pageSizeSelect.className = "table-pagination-page-size";
  pageSizeSelect.setAttribute("aria-label", "Rows per page");

  TABLE_PAGE_SIZES.forEach((size) => {
    const option = document.createElement("option");
    option.value = String(size);
    option.textContent = String(size);
    pageSizeSelect.appendChild(option);
  });

  pageSizeSelect.value = String(state.pageSize);
  pageSizeLabel.appendChild(pageSizeSelect);

  const pageLabel = document.createElement("span");
  pageLabel.className = "table-pagination-page";
  pageLabel.setAttribute("aria-live", "polite");

  const previousButton = document.createElement("button");
  previousButton.type = "button";
  previousButton.className = "table-pagination-button";
  previousButton.textContent = "Previous";
  previousButton.setAttribute("aria-label", "Previous page");

  const nextButton = document.createElement("button");
  nextButton.type = "button";
  nextButton.className = "table-pagination-button";
  nextButton.textContent = "Next";
  nextButton.setAttribute("aria-label", "Next page");

  previousButton.addEventListener("click", () => {
    state.page = Math.max(1, state.page - 1);
    renderPaginatedTable(
      tableBody,
      state,
      summary,
      pageLabel,
      previousButton,
      nextButton,
    );
  });

  nextButton.addEventListener("click", () => {
    const pageCount = Math.max(
      1,
      Math.ceil(state.rows.length / state.pageSize),
    );
    state.page = Math.min(pageCount, state.page + 1);
    renderPaginatedTable(
      tableBody,
      state,
      summary,
      pageLabel,
      previousButton,
      nextButton,
    );
  });

  pageSizeSelect.addEventListener("change", () => {
    state.pageSize = Number(pageSizeSelect.value);
    state.page = 1;
    renderPaginatedTable(
      tableBody,
      state,
      summary,
      pageLabel,
      previousButton,
      nextButton,
    );
  });

  controls.append(pageSizeLabel, pageLabel, previousButton, nextButton);
  container.append(summary, controls);
  anchor.insertAdjacentElement("afterend", container);

  state.summary = summary;
  state.pageLabel = pageLabel;
  state.previousButton = previousButton;
  state.nextButton = nextButton;
  state.pageSizeSelect = pageSizeSelect;

  return container;
}

function renderPaginatedTable(
  tableBody,
  state,
  summary = state.summary,
  pageLabel = state.pageLabel,
  previousButton = state.previousButton,
  nextButton = state.nextButton,
) {
  const pageCount = Math.max(1, Math.ceil(state.rows.length / state.pageSize));
  state.page = Math.min(state.page, pageCount);

  const firstIndex = (state.page - 1) * state.pageSize;
  const visibleRows = state.rows.slice(firstIndex, firstIndex + state.pageSize);
  tableBody.replaceChildren(...visibleRows);

  const firstVisible = state.rows.length ? firstIndex + 1 : 0;
  const lastVisible = Math.min(
    firstIndex + visibleRows.length,
    state.rows.length,
  );
  summary.textContent = state.isEmpty
    ? "No records to display"
    : `Showing ${firstVisible}–${lastVisible} of ${state.rows.length}`;
  pageLabel.textContent = `Page ${state.page} of ${pageCount}`;
  previousButton.disabled = state.page <= 1;
  nextButton.disabled = state.page >= pageCount;
}

function paginateTable(tableBodyId) {
  const tableBody = document.getElementById(tableBodyId);
  if (!tableBody) return;

  const state = tablePaginationStates.get(tableBodyId) || {
    page: 1,
    pageSize: 10,
    rows: [],
  };
  const rows = [...tableBody.children].filter((row) => row.matches("tr"));
  const emptyCell =
    rows.length === 1 ? rows[0].querySelector("td[colspan]") : null;

  state.rows = rows;
  state.isEmpty = Boolean(emptyCell);
  state.pageSize = TABLE_PAGE_SIZES.includes(state.pageSize)
    ? state.pageSize
    : 10;
  state.page = Math.min(
    state.page,
    Math.max(1, Math.ceil(rows.length / state.pageSize)),
  );

  tablePaginationStates.set(tableBodyId, state);
  getTablePaginationContainer(tableBody, state);
  renderPaginatedTable(tableBody, state);
}

document.addEventListener("input", resetTablePaginationForFilter);
document.addEventListener("change", resetTablePaginationForFilter);
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("tbody[id]").forEach((tableBody) => {
    paginateTable(tableBody.id);
  });
});

function resetTablePaginationForFilter(event) {
  if (event.target.closest(".table-pagination")) return;

  const pageSection = event.target.closest(".page-section");
  if (!pageSection) return;

  tablePaginationStates.forEach((state, tableBodyId) => {
    const tableBody = document.getElementById(tableBodyId);

    if (tableBody?.closest(".page-section") !== pageSection) return;

    state.page = 1;
    renderPaginatedTable(tableBody, state);
  });
}
