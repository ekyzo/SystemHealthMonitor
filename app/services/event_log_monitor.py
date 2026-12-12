import win32evtlog
import win32evtlogutil
import pywintypes


class EventLogMonitor:

    EVENT_TYPES = {
        win32evtlog.EVENTLOG_ERROR_TYPE: "Error",
        win32evtlog.EVENTLOG_WARNING_TYPE: "Warning",
        win32evtlog.EVENTLOG_INFORMATION_TYPE: "Information",
        win32evtlog.EVENTLOG_AUDIT_SUCCESS: "Audit Success",
        win32evtlog.EVENTLOG_AUDIT_FAILURE: "Audit Failure",
    }

    ALLOWED_LOGS = ("Application", "System")

    def get_events(self, log_name="Application", event_type="all", limit=100):

        if log_name not in self.ALLOWED_LOGS:
            raise ValueError("Unsupported event log.")

        limit = max(1, min(int(limit), 500))

        if event_type.lower() not in ("all", "error", "warning", "information"):
            raise ValueError("Invalid event type.")

        handle = None
        events = []

        try:
            handle = win32evtlog.OpenEventLog(None, log_name)

            flags = (
                win32evtlog.EVENTLOG_BACKWARDS_READ
                | win32evtlog.EVENTLOG_SEQUENTIAL_READ
            )

            while len(events) < limit:

                batch = win32evtlog.ReadEventLog(handle, flags, 0)

                if not batch:
                    break

                for event in batch:

                    event_type_name = self.EVENT_TYPES.get(event.EventType, "Unknown")

                    if (
                        event_type.lower() != "all"
                        and event_type_name.lower() != event_type.lower()
                    ):
                        continue

                    try:
                        description = win32evtlogutil.SafeFormatMessage(event, log_name)
                    except Exception:
                        description = "\n".join(
                            str(item) for item in (event.StringInserts or [])
                        )

                    events.append(
                        {
                            "record_id": event.RecordNumber,
                            "event_id": event.EventID & 0xFFFF,
                            "source": event.SourceName,
                            "event_type": event_type_name,
                            "category": event.EventCategory,
                            "timestamp": event.TimeGenerated.Format(),
                            "computer": event.ComputerName,
                            "description": description.strip(),
                        }
                    )

                    if len(events) >= limit:
                        break

            return {
                "log_name": log_name,
                "event_type": event_type,
                "total_returned": len(events),
                "events": events,
            }

        except pywintypes.error as error:
            raise PermissionError(f"Unable to access the {log_name} event log: {error}")

        finally:
            if handle is not None:
                win32evtlog.CloseEventLog(handle)


event_log_monitor = EventLogMonitor()
