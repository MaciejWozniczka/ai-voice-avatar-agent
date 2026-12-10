import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, MessageSquareText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_MESSAGE_LENGTH } from "@/lib/chat";
import { canSend } from "@/lib/training-session";
import { cn } from "@/lib/utils";
import type { TrainingSession } from "./use-training-session";

function inputHint(session: TrainingSession): string {
  if (canSend(session.status)) return "Odpowiedzi generuje Azure OpenAI";
  if (session.status === "responding") return "Poczekaj na odpowiedź Kasi";
  return "Połącz się, aby wysłać pytanie";
}

export function TranscriptPanel({ session }: { session: TrainingSession }) {
  const [question, setQuestion] = useState("");
  const sendable = canSend(session.status) && question.trim().length > 0;
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [session.messages, session.status]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!sendable) return;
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
      </div>
      <div
        className="transcript-scroll"
        ref={scrollRef}
        role="log"
        aria-label="Transkrypcja rozmowy"
        aria-live="polite"
      >
        <div className="conversation-date">
          <span />
          Dzisiejsza rozmowa
          <span />
        </div>
        {session.messages.map((message) => (
          <article key={message.id} className={cn("message", `message-${message.role}`)}>
            <div className={cn("message-avatar", message.role === "user" && "user-avatar")}>
              {message.role === "assistant" ? <Sparkles size={15} /> : "TY"}
            </div>
            <div className="message-content">
              <div className="message-meta">
                <strong>{message.role === "assistant" ? "Kasia" : "Ty"}</strong>
                <time>{message.time}</time>
              </div>
              <div className="message-bubble">{message.text}</div>
            </div>
          </article>
        ))}
        {session.status === "responding" && (
          <div className="typing-message">
            <Sparkles size={14} />
            <span>Kasia przygotowuje odpowiedź</span>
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
            maxLength={MAX_MESSAGE_LENGTH}
          />
          <Button size="icon" type="submit" title="Wyślij" aria-label="Wyślij" disabled={!sendable}>
            <ArrowUp />
          </Button>
        </div>
        <div className="input-note">
          <span>{inputHint(session)}</span>
          <span>Wyślij ↵</span>
        </div>
      </form>
    </section>
  );
}
