import { Activity, ChevronDown, Clock3, FlaskConical, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exampleMetrics } from "@/lib/training-session";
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
        <span className="small-badge">Przykładowa</span>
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
            <span className="status-indicator" />
          </div>
        </div>
        <div className="diagnostics-metrics-group">
          <div className="metrics-heading">
            <h3>Opóźnienia</h3>
            <span>Wartości przykładowe</span>
          </div>
          <div className="metrics">
            {exampleMetrics.map((metric) => (
              <div
                className={`metric ${metric.width === "total" ? "metric-total" : ""}`}
                key={metric.label}
              >
                <div className="metric-row">
                  <span>{metric.label}</span>
                  <strong>
                    {session.hasMetrics ? metric.value.toLocaleString("pl-PL") : "—"}
                    <small>ms</small>
                  </strong>
                </div>
                <div className="metric-track">
                  <span
                    className={`metric-fill metric-${metric.width} ${session.hasMetrics ? "metric-visible" : ""}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="diagnostics-events-group">
          <div className="events-heading">
            <h3>
              <Clock3 size={15} />
              Historia zdarzeń
            </h3>
            <span>{session.events.length}</span>
          </div>
          <div className="events-list" role="log" aria-label="Przykładowa historia zdarzeń">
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
        <details className="simulation-options">
          <summary>
            <FlaskConical size={13} />
            Opcje symulacji
            <ChevronDown size={13} />
          </summary>
          <Button
            variant="ghost"
            size="sm"
            onClick={session.simulateError}
            disabled={session.status === "Błąd"}
          >
            <RotateCcw size={13} />
            Symuluj błąd połączenia
          </Button>
        </details>
      </div>
    </section>
  );
}
