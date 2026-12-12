# System Health Monitor

A Windows-based local system monitoring web application built with **Python, FastAPI, SQLite, and JavaScript**.

System Health Monitor provides a centralized dashboard for monitoring system performance, Windows services, network activity, disk health, system events, and historical resource usage.

The application runs locally on the monitored Windows computer, allowing users to access system information through a web browser without relying on external cloud services.

## Features

### System Monitoring
- CPU and memory utilization.
- Disk capacity and storage utilization.
- Network upload and download throughput.
- Running process monitoring.
- Per-process CPU and memory history.
- Disk read/write performance.
- SMART disk health information where supported.

### Network Monitoring
- Network interface statistics.
- Network traffic monitoring.
- TCP connectivity diagnostics.
- Network connectivity history.
- Network usage alerts.
- Network traffic history and CSV export.

### Windows Monitoring
- Windows service monitoring.
- Service status and details.
- Service start and stop controls (subject to Windows permissions).
- Windows service failure detection.
- Application and System Event Viewer logs.
- Startup application monitoring.

### Health Diagnostics and Alerts
- System health assessment.
- Configurable CPU, memory, and disk thresholds.
- Alert creation, acknowledgment, and resolution.
- Native Windows notifications.
- Network connectivity alerts.

### Historical Monitoring
- Historical CPU, memory, disk, and network metrics.
- Configurable historical time ranges.
- Performance charts and summaries.
- Persistent SQLite-based history.
- Automatic historical data retention.

### Database Management
- SQLite database storage.
- Database size monitoring.
- Database growth history.
- Database integrity checks.
- WAL mode and checkpoint management.
- Database maintenance history.

### Reports
- Performance report preview.
- CSV report generation and download.
- Scheduled daily and weekly reports.
- Automatic report retention and cleanup.

### Application Management
- Centralized application configuration.
- Configurable monitoring intervals.
- Rotating application and error logs.
- Centralized exception handling.
- API request validation.
- Environment-based configuration.
- Local-only server binding.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| API Server | Uvicorn |
| Frontend | HTML, CSS, JavaScript |
| Charts | Chart.js |
| Database | SQLite |
| System Monitoring | psutil |
| Windows Integration | pywin32, PowerShell |
| Windows Notifications | winotify |
| Data Validation | Pydantic |

## Architecture

The application follows a local client-server architecture.

```text
                  Windows Computer
                         |
                         |
                 Web Browser
                         |
                  HTTP Requests
                         |
                         v
                FastAPI Application
                         |
          +--------------+--------------+
          |              |              |
          v              v              v
    System Monitor   API Routes    Background Service
          |              |              |
          +--------------+--------------+
                         |
              +----------+----------+
              |                     |
              v                     v
          SQLite Database      Windows OS
              |                     |
              v                     v
       Historical Metrics     System Information
       Alerts and Events       Services and Events
       Reports and Records    Disk and Network Data
```

The frontend communicates with the FastAPI backend through HTTP endpoints. Background tasks periodically collect system metrics, evaluate configured thresholds, maintain historical records, and execute scheduled operations.

SQLite provides persistent storage for historical metrics, alerts, service events, and application records.

## Project Structure

```text
SystemHealthMonitor/
│
├── app/
│   ├── database/
│   ├── routes/
│   ├── services/
│   └── settings.py
│
├── frontend/
│   ├── css/
│   ├── js/
│   └── index.html
│
├── data/
├── logs/
├── reports/
├── scripts/
│
├── requirements.txt
├── main.py
├── run.py
├── README.md
└── .gitignore
```

Runtime data, logs, and generated reports are stored separately from the application source code.

## Installation

### Prerequisites

- Windows 10 or Windows 11.
- Python installed and available through the command line.
- Git (optional, for cloning the repository).

### 1. Clone the repository

```powershell
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd SystemHealthMonitor
```

### 2. Create a virtual environment

```powershell
python -m venv .venv
```

### 3. Activate the virtual environment

```powershell
python -m venv .venv
```

### 4. Install dependencies

```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 5. Start the application

```powershell
python run.py
```

### 6. Open the dashboard

Open your browser and navigate to:

```text
http://127.0.0.1:8000
```

## Configuration

The application supports environment-based configuration.

| Variable | Default | Description |
|---|---|---|
| `APP_HOST` | `127.0.0.1` | Local server address |
| `APP_PORT` | `8000` | Application port |
| `APP_ENV` | `development` | Application environment |
| `APP_LOG_LEVEL` | `INFO` | Logging verbosity |

Example PowerShell configuration:

```powershell
$env:APP_ENV = "production"
$env:APP_PORT = "8001"
$env:APP_LOG_LEVEL = "INFO"

python run.py
```

The application validates configuration values and only permits loopback IP addresses for local access.

## Data Storage

SQLite is used to persist application data, including:

- Historical system metrics.
- Network connectivity history.
- System alerts.
- Windows service state changes and failure events.
- Process resource history.
- Database maintenance history.

Application logs and generated CSV reports are stored in their respective directories.

## Security and Deployment

System Health Monitor is designed as a **local Windows-hosted web application**.

- The server binds to `127.0.0.1` by default.
- Non-loopback server addresses are rejected.
- The frontend and API are served from the same application.
- No cloud infrastructure is required.
- Certain Windows operations may require administrator privileges.

The application is intended to monitor the Windows computer on which it is running, rather than act as a centralized remote monitoring server.

## Limitations

- Some hardware information depends on operating system and hardware support.
- SMART information may not be available for every storage device.
- Windows service control operations are subject to account permissions.
- Some monitoring capabilities are Windows-specific.
- Chart.js is loaded through its external CDN, so charts require internet access unless the library is hosted locally.
- System metrics represent the local machine running the application.

## Screenshots

Screenshots of the dashboard and monitoring pages will be added here.

## License

A license has not yet been selected. All rights are reserved unless a license is added to this repository.