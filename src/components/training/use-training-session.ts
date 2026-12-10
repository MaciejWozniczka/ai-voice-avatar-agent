import { useEffect, useRef, useState } from "react";
import type { SpeechRecognizer } from "microsoft-cognitiveservices-speech-sdk";
import { SPEECH_TOKEN_RENEWAL_MS } from "@/lib/avatar-config";
import {
  createAvatarConnection,
  createSpeechRecognizer,
  startRecognition,
  stopRecognition,
  type AvatarConnection,
} from "@/lib/azure-avatar";
import { getChatResponse, getSpeechSession } from "@/lib/azure-functions";
import { MAX_HISTORY_MESSAGES, type ChatMessage } from "@/lib/chat";
import { readChatStream } from "@/lib/chat-stream";
import { SpeechQueue } from "@/lib/speech-queue";
import {
  canConnect,
  canSend,
  type SessionEvent,
  type SessionEventKind,
  type SessionStatus,
  type TranscriptMessage,
} from "@/lib/training-session";

const MAX_EVENTS = 20;

const formatTime = (withSeconds: boolean) =>
  new Date().toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
  });

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export function useTrainingSession() {
  const [status, setStatus] = useState<SessionStatus>("disconnected");
  const [muted, setMuted] = useState(true);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const sequence = useRef(1);
  // Zwiększana przy każdym rozłączeniu; asynchroniczne operacje z poprzedniej sesji ją porównują
  // i nie modyfikują stanu, jeśli sesja już się zmieniła.
  const generation = useRef(0);
  const busy = useRef(false);
  const listening = useRef(false);
  const avatar = useRef<AvatarConnection | null>(null);
  const recognizer = useRef<SpeechRecognizer | null>(null);
  const renewal = useRef<ReturnType<typeof setInterval> | null>(null);
  const request = useRef<AbortController | null>(null);
  const history = useRef<ChatMessage[]>([]);

  const nextId = () => sequence.current++;
  const isCurrent = (session: number) => session === generation.current;
  const idleStatus = (): SessionStatus => (listening.current ? "listening" : "ready");

  const log = (text: string, kind: SessionEventKind = "info") =>
    setEvents((prev) =>
      [{ id: nextId(), time: formatTime(true), text, kind }, ...prev].slice(0, MAX_EVENTS),
    );

  const cleanup = () => {
    generation.current++;
    busy.current = false;
    listening.current = false;
    request.current?.abort();
    request.current = null;
    if (renewal.current) clearInterval(renewal.current);
    renewal.current = null;
    recognizer.current?.close();
    recognizer.current = null;
    avatar.current?.close();
    avatar.current = null;
    setStream(null);
  };

  useEffect(() => cleanup, []);

  const fail = (error: unknown) => {
    cleanup();
    setMuted(true);
    setStatus("error");
    log(errorMessage(error, "Wystąpił błąd połączenia."), "error");
  };

  const failIfCurrent = (session: number, message: string) => {
    if (isCurrent(session)) fail(new Error(message));
  };

  const renewToken = async (session: number) => {
    try {
      const { token } = await getSpeechSession();
      if (!isCurrent(session)) return;
      if (recognizer.current) recognizer.current.authorizationToken = token;
      avatar.current?.setToken(token);
    } catch {
      failIfCurrent(session, "Nie udało się odnowić sesji Azure Speech.");
    }
  };

  const connect = async () => {
    if (!canConnect(status)) return;
    cleanup();
    const session = generation.current;
    setStatus("connecting");
    log("Łączenie z Azure Speech");
    try {
      const credentials = await getSpeechSession();
      if (!isCurrent(session)) return;
      const connection = createAvatarConnection(credentials, {
        onStream: setStream,
        onConnectionFailed: () => failIfCurrent(session, "Połączenie awatara zostało przerwane."),
      });
      avatar.current = connection;
      await connection.start();
      if (!isCurrent(session)) return;
      recognizer.current = createSpeechRecognizer(connection.speechConfig, {
        onRecognized: (text) => {
          if (listening.current) void sendMessage(text);
        },
        onError: () => failIfCurrent(session, "Rozpoznawanie mowy zostało przerwane."),
      });
      renewal.current = setInterval(() => void renewToken(session), SPEECH_TOKEN_RENEWAL_MS);
      setStatus("ready");
      log("Połączono z awatarem", "success");
    } catch (error) {
      if (isCurrent(session)) fail(error);
    }
  };

  const disconnect = () => {
    cleanup();
    setMuted(true);
    setStatus("disconnected");
    log("Rozłączono sesję");
  };

  const start = async () => {
    const speech = recognizer.current;
    if (!speech || listening.current) return;
    const session = generation.current;
    try {
      await startRecognition(speech);
      if (!isCurrent(session)) return;
      listening.current = true;
      setMuted(false);
      setStatus(busy.current ? "responding" : "listening");
      log("Mikrofon włączony", "success");
    } catch (error) {
      if (isCurrent(session)) fail(error);
    }
  };

  const toggleMute = async () => {
    const speech = recognizer.current;
    if (!speech) return;
    if (!listening.current) return start();
    const session = generation.current;
    listening.current = false;
    try {
      await stopRecognition(speech);
      if (!isCurrent(session)) return;
      setMuted(true);
      setStatus(busy.current ? "responding" : "ready");
      log("Mikrofon wyłączony");
    } catch (error) {
      if (isCurrent(session)) fail(error);
    }
  };

  const upsertMessage = (message: TranscriptMessage) =>
    setMessages((prev) =>
      prev.some((item) => item.id === message.id)
        ? prev.map((item) => (item.id === message.id ? message : item))
        : [...prev, message],
    );

  const sendMessage = async (text: string) => {
    const question = text.trim();
    const connection = avatar.current;
    if (!question || busy.current || !connection) return;
    busy.current = true;
    const session = generation.current;
    // Zostawiamy miejsce na odpowiedź, by cała historia mieściła się w limicie serwera.
    const nextHistory = [...history.current, { role: "user" as const, content: question }].slice(
      1 - MAX_HISTORY_MESSAGES,
    );
    upsertMessage({ id: nextId(), role: "user", text: question, time: formatTime(false) });
    setStatus("responding");

    const controller = new AbortController();
    request.current = controller;
    const startedAt = performance.now();
    const elapsed = () => `${Math.round(performance.now() - startedAt)} ms`;
    const queue = new SpeechQueue({
      speak: connection.speak,
      signal: controller.signal,
      onFirstPhrase: () => log(`Pierwsze zdanie wysłane do awatara po ${elapsed()}`),
      // Błąd odtwarzania przerywa też odbieranie odpowiedzi.
      onError: () => controller.abort(),
    });

    try {
      const response = await getChatResponse({ data: nextHistory, signal: controller.signal });
      const answer = { id: nextId(), role: "assistant" as const, text: "", time: "" };
      try {
        for await (const fragment of readChatStream(response)) {
          if (!isCurrent(session)) return;
          if (!answer.text) {
            log(`Pierwszy fragment odpowiedzi AI po ${elapsed()}`);
            answer.time = formatTime(false);
          }
          answer.text += fragment;
          upsertMessage({ ...answer });
          queue.push(fragment);
        }
      } catch (error) {
        // Jeśli przyczyną był błąd odtwarzania, drain() zgłosi właśnie jego.
        await queue.drain();
        throw error;
      }
      if (!answer.text.trim()) throw new Error("Azure OpenAI zwróciło pustą odpowiedź.");
      queue.finish();
      await queue.drain();
      if (!isCurrent(session)) return;
      history.current = [...nextHistory, { role: "assistant", content: answer.text }];
      setStatus(idleStatus());
    } catch (error) {
      if (isCurrent(session)) {
        log(errorMessage(error, "Nie udało się uzyskać odpowiedzi."), "error");
        setStatus(idleStatus());
      }
    } finally {
      if (isCurrent(session)) {
        busy.current = false;
        request.current = null;
      }
    }
  };

  const send = (text: string) => {
    if (canSend(status)) void sendMessage(text);
  };

  return { status, muted, messages, events, stream, connect, disconnect, start, toggleMute, send };
}

export type TrainingSession = ReturnType<typeof useTrainingSession>;
