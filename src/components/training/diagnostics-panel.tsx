import { Activity, Clock3 } from "lucide-react";
import type { TrainingSession } from "./use-training-session";
export function DiagnosticsPanel({ session }: { session: TrainingSession }) {
  const connected = ["Gotowy", "Słucham", "Odpowiadam"].includes(session.status);
  return (
    <section className="diagnostics-panel">
      <div className="section-heading">
        <div className="heading-icon">
          <Activity size={17} />
        </div>
        <h2>Diagnostyka sesji</h2>
      </div>
      <div className="diagnostics-content">
        <div className="diagnostics-status-group">
          <div className="diagnostic-label">STATUS SESJI</div>
          <div
            className={`session-status ${connected ? "session-connected" : ""} ${session.status === "Błąd" ? "session-error" : ""}`}
          >
            <span
              className={`status-dot ${connected ? "connected" : session.status === "Błąd" ? "error" : ""}`}
            />
            <strong>{session.status}</strong>
          </div>
        </div>
        <div className="diagnostics-events-group">
          <div className="events-heading">
            <h3>
              <Clock3 size={15} /> Historia zdarzeń
            </h3>
            <span>{session.events.length}</span>
          </div>
          <div className="events-list" role="log" aria-label="Historia zdarzeń">
            {session.events.map((event) => (
              <div className="event" key={event.id}>
                <span className={`event-dot event-${event.kind}`} />
                <div>
                  <time>{event.time}</time>
                  <p>{event.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
