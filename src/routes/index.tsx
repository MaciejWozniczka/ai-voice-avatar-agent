import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Check, FlaskConical } from "lucide-react";
import { AvatarPanel } from "@/components/training/avatar-panel";
import { DiagnosticsPanel } from "@/components/training/diagnostics-panel";
import { TranscriptPanel } from "@/components/training/transcript-panel";
import { useTrainingSession } from "@/components/training/use-training-session";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rozmowa z Anną — Asystentka szkoleniowa AI" },
      {
        name: "description",
        content:
          "Przykładowa rozmowa z Anną, wirtualną asystentką szkoleniową. Ćwicz podstawy udzielania feedbacku w interaktywnym prototypie.",
      },
      { property: "og:title", content: "Rozmowa z Anną — Asystentka szkoleniowa AI" },
      {
        property: "og:description",
        content:
          "Przestrzeń treningowa z awatarem Anny, polską transkrypcją i diagnostyką demonstracyjnej sesji.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const session = useTrainingSession();
  return (
    <div className="app-shell">
      <main className="main-content">
        <div className="page-heading">
          <div className="page-heading-text">
            <h1>Rozmowa z awatarem AI</h1>
            <p>Twoja przestrzeń do ćwiczeń, pytań i rozwoju.</p>
          </div>
          <span className="prototype-badge">
            <FlaskConical size={13} />
            Prototyp
          </span>
        </div>
        <div className="knowledge-band">
          <div className="knowledge-icon">
            <BookOpen size={21} />
          </div>
          <div className="knowledge-text">
            <span>BAZA WIEDZY</span>
            <strong>Materiały szkoleniowe – Podstawy udzielania feedbacku</strong>
          </div>
          <div className="knowledge-tag">
            <Check size={13} />
            Materiały przykładowe
          </div>
        </div>
        <div className="workspace">
          <AvatarPanel session={session} />
          <TranscriptPanel session={session} />
        </div>
        <DiagnosticsPanel session={session} />
        <footer className="app-footer">
          <span>
            Prototyp stworzony przez <strong>Deadline Maciej Woźniczka</strong>
          </span>
          <span className="footer-status">
            <span className="status-dot" />
            Backend niepodłączony<span className="footer-dot">·</span>Wersja 0.1
          </span>
        </footer>
      </main>
    </div>
  );
}
