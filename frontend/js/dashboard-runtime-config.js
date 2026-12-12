const RUNTIME_CONFIG_API = "http://127.0.0.1:8000";

let runtimeConfiguration = {
  metrics_interval_seconds: 10,
};

async function loadRuntimeConfiguration() {
  try {
    const response = await fetch(`${RUNTIME_CONFIG_API}/api/configuration`);

    if (!response.ok) {
      throw new Error("Failed to load runtime configuration.");
    }

    const data = await response.json();

    runtimeConfiguration.metrics_interval_seconds =
      data.configuration.monitoring.metrics_interval_seconds;

    console.log(
      "Runtime refresh interval:",
      runtimeConfiguration.metrics_interval_seconds,
      "seconds",
    );
  } catch (error) {
    console.error("Runtime configuration error:", error);
  }
}
