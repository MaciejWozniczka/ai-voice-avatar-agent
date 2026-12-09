import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessageSquareText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canSend } from "@/lib/training-session";
import type { TrainingSession } from "./use-training-session";
export function TranscriptPanel({ session }: { session: TrainingSession }) {
  const [question, setQuestion] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [session.messages, session.status]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend(session.status) || !question.trim()) return;
    session.send(question);
    setQuestion("");
  };
  return (
    <section className="transcript-panel">
      <div className="section-heading">
        <div className="heading-icon">
          <MessageSquareText size={17} />
        </div>
        <h2>Transkrypcja rozmowy</h2>
        <span className="small-badge">Przykładowa</span>
      </div>
      <div
        className="transcript-scroll"
        ref={scrollRef}
        role="log"
        aria-label="Przykładowa transkrypcja rozmowy"
        aria-live="polite"
      >
        <div className="conversation-date">
          <span />
          Dzisiejsza rozmowa
          <span />
        </div>
        {session.messages.map((message) => (
          <article
            key={message.id}
            className={`message ${message.role === "anna" ? "message-anna" : "message-user"}`}
          >
            <div className={`message-avatar ${message.role === "user" ? "user-avatar" : ""}`}>
              {message.role === "anna" ? <Sparkles size={15} /> : "TY"}
            </div>
            <div className="message-content">
              <div className="message-meta">
                <strong>{message.role === "anna" ? "Anna" : "Ty"}</strong>
                <time>{message.time}</time>
              </div>
              <div className="message-bubble">{message.text}</div>
            </div>
          </article>
        ))}
        {session.status === "Odpowiadam" && (
          <div className="typing-message">
            <Sparkles size={14} />
            <span>Anna przygotowuje odpowiedź</span>
            <span className="typing-dots">•••</span>
          </div>
        )}
      </div>
      <form onSubmit={submit} className="question-form">
        <div className="question-input">
          <Input
            aria-label="Wpisz pytanie"
            placeholder="Wpisz pytanie..."
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={1500}
          />
          <Button
            size="icon"
            type="submit"
            title="Wyślij"
            aria-label="Wyślij"
            disabled={!question.trim() || !canSend(session.status)}
          >
            <ArrowUp />
          </Button>
        </div>
        <div className="input-note">
          <span>
            {canSend(session.status)
              ? "Odpowiedzi są generowane lokalnie — symulacja"
              : session.status === "Odpowiadam"
                ? "Poczekaj na przykładową odpowiedź Anny"
                : "Połącz się, aby wysłać pytanie"}
          </span>
          <span>Wyślij ↵</span>
        </div>
      </form>
    </section>
  );
}
