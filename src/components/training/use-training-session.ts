import { useEffect, useRef, useState } from "react";
import {
  canSend,
  exampleAnswer,
  initialMessages,
  type Message,
  type SessionStatus,
} from "@/lib/training-session";
export function useTrainingSession() {
  const [status, setStatus] = useState<SessionStatus>("Rozłączono");
  const [muted, setMuted] = useState(false);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [hasMetrics, setHasMetrics] = useState(false);
  const [events, setEvents] = useState([
    { id: 1, time: "10:24:00", text: "Przygotowano środowisko demonstracyjne", kind: "info" },
  ]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sequence = useRef(10);
  const clock = () => new Date().toLocaleTimeString("pl-PL");
  const log = (text: string, kind = "info") =>
    setEvents((prev) =>
      [{ id: sequence.current++, time: clock(), text, kind }, ...prev].slice(0, 20),
    );
  const cancel = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (callback: () => void, delay: number) => {
    timers.current.push(setTimeout(callback, delay));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const connect = () => {
    if (status !== "Rozłączono" && status !== "Błąd") return;
    cancel();
    setStatus("Łączenie");
    log("Rozpoczęto symulację połączenia");
    later(() => {
      setStatus("Gotowy");
      log("Sesja demonstracyjna jest gotowa", "success");
    }, 1200);
  };
  const disconnect = () => {
    cancel();
    setStatus("Rozłączono");
    setMuted(false);
    log("Rozłączono sesję demonstracyjną");
  };
  const start = () => {
    if (status !== "Gotowy") return;
    setStatus("Słucham");
    log("Rozpoczęto rozmowę demonstracyjną", "success");
  };
  const toggleMute = () => {
    setMuted((prev) => !prev);
    log(muted ? "Włączono mikrofon (symulacja)" : "Wyciszono mikrofon (symulacja)");
  };
  const send = (text: string) => {
    const question = text.trim();
    if (!question || !canSend(status)) return;
    setMessages((prev) => [
      ...prev,
      { id: sequence.current++, role: "user", text: question, time: clock().slice(0, 5) },
    ]);
    setStatus("Odpowiadam");
    log("Przygotowywanie przykładowej odpowiedzi");
    later(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: sequence.current++,
          role: "anna",
          text: exampleAnswer(question),
          time: clock().slice(0, 5),
        },
      ]);
      setStatus("Słucham");
      setHasMetrics(true);
      log("Wyświetlono przykładową odpowiedź", "success");
    }, 1700);
  };
  const simulateError = () => {
    cancel();
    setStatus("Błąd");
    log("Przykładowy błąd połączenia — możesz połączyć ponownie", "error");
  };
  return {
    status,
    muted,
    messages,
    events,
    hasMetrics,
    connect,
    disconnect,
    start,
    toggleMute,
    send,
    simulateError,
  };
}
export type TrainingSession = ReturnType<typeof useTrainingSession>;
