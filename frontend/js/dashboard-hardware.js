let hardwareFetching = false;

async function fetchHardwareMetrics() {
  if (hardwareFetching) return;

  hardwareFetching = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/hardware`);

    if (!response.ok) {
      throw new Error("Failed to retrieve hardware information.");
    }

    const data = await response.json();

    updateHardwareCPU(data.cpu);
    renderHardwareGPU(data.gpu);
    renderHardwareTemperatures(data.temperatures);
    renderHardwareFans(data.fans);

    document.getElementById("hardware-message").hidden = true;
  } catch (error) {
    console.error("Hardware monitoring error:", error);

    const message = document.getElementById("hardware-message");
    message.textContent = error.message;
    message.hidden = false;
  } finally {
    hardwareFetching = false;
  }
}

function updateHardwareCPU(cpu) {
  document.getElementById("hardware-cpu-name").textContent =
    cpu.name || "Unknown";

  document.getElementById("hardware-cpu-manufacturer").textContent =
    cpu.manufacturer || "Unknown";

  document.getElementById("hardware-cpu-cores").textContent = cpu.cores ?? "--";

  document.getElementById("hardware-cpu-threads").textContent =
    cpu.logical_processors ?? "--";

  document.getElementById("hardware-cpu-max-clock").textContent =
    `${cpu.max_clock_mhz || 0} MHz`;

  document.getElementById("hardware-cpu-current-clock").textContent =
    `${cpu.current_clock_mhz || 0} MHz`;

  const usage = Math.min(100, Math.max(0, Number(cpu.usage_percent) || 0));

  document.getElementById("hardware-cpu-usage").textContent =
    `${usage.toFixed(1)}%`;

  document.getElementById("hardware-cpu-progress").style.width = `${usage}%`;
}

function renderHardwareGPU(gpus) {
  const container = document.getElementById("hardware-gpu-container");

  if (!gpus || gpus.length === 0) {
    container.innerHTML = `
            <p class="events-empty">No graphics adapters detected.</p>
        `;
    return;
  }

  container.innerHTML = gpus
    .map(
      (gpu) => `
        <div class="hardware-info-card hardware-gpu-card">
            <span>Graphics Adapter</span>

            <h3>${escapeHtml(gpu.name)}</h3>

            <div class="hardware-card-detail">
                <span>Video Processor</span>
                <strong>${escapeHtml(gpu.video_processor || "Unknown")}</strong>
            </div>

            <div class="hardware-card-detail">
                <span>Driver Version</span>
                <strong>${escapeHtml(gpu.driver_version || "Unknown")}</strong>
            </div>

            <div class="hardware-card-detail">
                <span>Resolution</span>
                <strong>${escapeHtml(gpu.resolution || "Unknown")}</strong>
            </div>
        </div>
    `,
    )
    .join("");
}

function renderHardwareTemperatures(data) {
  const container = document.getElementById("hardware-temperature-container");

  if (!data || !data.available || !data.sensors.length) {
    container.innerHTML = `
            <div class="hardware-unavailable">
                <strong>Temperature readings unavailable</strong>
                <p>
                    Your system does not expose compatible thermal sensor
                    readings through the current Windows interface.
                </p>
            </div>
        `;
    return;
  }

  container.innerHTML = data.sensors
    .map(
      (sensor) => `
        <div class="hardware-sensor-card">
            <span>${escapeHtml(sensor.name)}</span>
            <h3>${sensor.temperature_celsius} °C</h3>
        </div>
    `,
    )
    .join("");
}

function renderHardwareFans(data) {
  const container = document.getElementById("hardware-fan-container");

  if (!data || !data.available || !data.fans.length) {
    container.innerHTML = `
            <div class="hardware-unavailable">
                <strong>Fan information unavailable</strong>
                <p>
                    Your system does not expose compatible fan information
                    through the current Windows interface.
                </p>
            </div>
        `;
    return;
  }

  container.innerHTML = data.fans
    .map(
      (fan) => `
        <div class="hardware-sensor-card">
            <span>${escapeHtml(fan.Name || "System Fan")}</span>
            <h3>${escapeHtml(fan.Status || "Unknown")}</h3>

            <p>
                Desired Speed:
                ${escapeHtml(fan.DesiredSpeed ?? "Unavailable")}
            </p>
        </div>
    `,
    )
    .join("");
}
