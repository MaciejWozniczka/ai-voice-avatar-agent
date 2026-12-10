import type { ChatRole } from "./chat";

export type SessionStatus =
  "disconnected" | "connecting" | "ready" | "listening" | "responding" | "error";

export const STATUS_LABELS: Record<SessionStatus, string> = {
  disconnected: "Rozłączono",
  connecting: "Łączenie",
  ready: "Gotowy",
  listening: "Słucham",
  responding: "Odpowiadam",
  error: "Błąd",
};

export type TranscriptMessage = { id: number; role: ChatRole; text: string; time: string };

export type SessionEventKind = "info" | "success" | "error";
export type SessionEvent = { id: number; time: string; text: string; kind: SessionEventKind };

/** Sesja z awatarem jest zestawiona (niezależnie od stanu mikrofonu). */
export function isConnected(status: SessionStatus): boolean {
  return status === "ready" || status === "listening" || status === "responding";
}

export function canConnect(status: SessionStatus): boolean {
  return status === "disconnected" || status === "error";
}

export function canSend(status: SessionStatus): boolean {
  return status === "ready" || status === "listening";
}
