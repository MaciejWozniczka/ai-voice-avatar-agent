import { useEffect, useRef, useState } from "react";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";
import { getChatResponse, getSpeechSession } from "@/lib/azure-functions";
import { readChatStream } from "@/lib/chat-stream";
import {
  AVATAR_VOICE,
  MIN_FIRST_SPEECH_CHUNK,
  MIN_SPEECH_CHUNK,
  takeSpeechChunk,
  toSpeechText,
  toSsml,
} from "@/lib/speech-text";
import { canSend, type Message, type SessionStatus } from "@/lib/training-session";

export function useTrainingSession() {
  const [status, setStatus] = useState<SessionStatus>("Rozłączono");
  const [muted, setMuted] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [events, setEvents] = useState<{ id: number; time: string; text: string; kind: string }[]>(
    [],
  );
  const [stream, setStream] = useState<MediaStream | null>(null);
  const sequence = useRef(1);
  const generation = useRef(0);
  const busy = useRef(false);
  const listening = useRef(false);
  const recognizer = useRef<SpeechSDK.SpeechRecognizer | null>(null);
  const synthesizer = useRef<SpeechSDK.AvatarSynthesizer | null>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const renewal = useRef<ReturnType<typeof setInterval> | null>(null);
  const request = useRef<AbortController | null>(null);
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const clock = () => new Date().toLocaleTimeString("pl-PL");
  const log = (text: string, kind = "info") =>
    setEvents((prev) =>
      [{ id: sequence.current++, time: clock(), text, kind }, ...prev].slice(0, 20),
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
    synthesizer.current?.close();
    synthesizer.current = null;
    peer.current?.close();
    peer.current = null;
    setStream(null);
  };
  useEffect(() => () => cleanup(), []);
  const fail = (error: unknown) => {
    cleanup();
    setMuted(true);
    setStatus("Błąd");
    log(error instanceof Error ? error.message : "Wystąpił błąd połączenia.", "error");
  };
  const connect = async () => {
    if (status !== "Rozłączono" && status !== "Błąd") return;
    cleanup();
    const current = generation.current;
    setStatus("Łączenie");
    log("Łączenie z Azure Speech");
    try {
      const credentials = await getSpeechSession();
      if (current !== generation.current) return;
      const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(
        credentials.token,
        credentials.region,
      );
      speechConfig.speechSynthesisVoiceName = AVATAR_VOICE;
      speechConfig.speechRecognitionLanguage = "pl-PL";
      const connection = new RTCPeerConnection({
        iceServers: [
          {
            urls: credentials.relay.Urls,
            username: credentials.relay.Username,
            credential: credentials.relay.Password,
          },
        ],
      });
      peer.current = connection;
      const media = new MediaStream();
      connection.ontrack = (event) => {
        media.addTrack(event.track);
        setStream(new MediaStream(media.getTracks()));
      };
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === "failed" && current === generation.current)
          fail(new Error("Połączenie awatara zostało przerwane."));
      };
      connection.addTransceiver("video", { direction: "sendrecv" });
      connection.addTransceiver("audio", { direction: "sendrecv" });
      const avatar = new SpeechSDK.AvatarSynthesizer(
        speechConfig,
        new SpeechSDK.AvatarConfig("celine", "", new SpeechSDK.AvatarVideoFormat()),
      );
      synthesizer.current = avatar;
      const result = await avatar.startAvatarAsync(connection);
      if (current !== generation.current) return;
      if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted)
        throw new Error("Nie udało się uruchomić awatara Azure.");
      const speech = new SpeechSDK.SpeechRecognizer(
        speechConfig,
        SpeechSDK.AudioConfig.fromDefaultMicrophoneInput(),
      );
      recognizer.current = speech;
      speech.recognized = (_sender, event) => {
        if (
          event.result.reason === SpeechSDK.ResultReason.RecognizedSpeech &&
          event.result.text &&
          listening.current
        )
          void sendMessage(event.result.text);
      };
      speech.canceled = (_sender, event) => {
        if (current === generation.current && event.reason === SpeechSDK.CancellationReason.Error)
          fail(new Error("Rozpoznawanie mowy zostało przerwane."));
      };
      renewal.current = setInterval(
        async () => {
          try {
            const fresh = await getSpeechSession();
            if (current === generation.current) {
              speech.authorizationToken = fresh.token;
              avatar.authorizationToken = fresh.token;
            }
          } catch {
            if (current === generation.current)
              fail(new Error("Nie udało się odnowić sesji Azure Speech."));
          }
        },
        8 * 60 * 1000,
      );
      setStatus("Gotowy");
      log("Połączono z awatarem", "success");
    } catch (error) {
      if (current === generation.current) fail(error);
    }
  };
  const disconnect = () => {
    cleanup();
    setMuted(true);
    setStatus("Rozłączono");
    log("Rozłączono sesję");
  };
  const start = () => {
    if (!recognizer.current || listening.current) return;
    recognizer.current.startContinuousRecognitionAsync(
      () => {
        listening.current = true;
        setMuted(false);
        setStatus("Słucham");
        log("Mikrofon włączony", "success");
      },
      (error) => fail(new Error(String(error))),
    );
  };
  const toggleMute = () => {
    if (!recognizer.current) return;
    if (!listening.current) {
      start();
      return;
    }
    listening.current = false;
    recognizer.current.stopContinuousRecognitionAsync(
      () => {
        setMuted(true);
        setStatus("Gotowy");
        log("Mikrofon wyłączony");
      },
      (error) => fail(new Error(String(error))),
    );
  };
  const sendMessage = async (text: string) => {
    const question = text.trim();
    if (!question || busy.current || !synthesizer.current) return;
    busy.current = true;
    const current = generation.current;
    const questionMessage = { role: "user" as const, content: question };
    const next = [...history.current, questionMessage].slice(-19);
    setMessages((prev) => [
      ...prev,
      { id: sequence.current++, role: "user", text: question, time: clock().slice(0, 5) },
    ]);
    setStatus("Odpowiadam");
    const controller = new AbortController();
    request.current = controller;
    const startedAt = performance.now();
    const elapsed = () => `${Math.round(performance.now() - startedAt)} ms`;
    try {
      const response = await getChatResponse({ data: next, signal: controller.signal });
      let answer = "";
      let pending = "";
      let streamDone = false;
      let speaking = false;
      let spoken = false;
      const answerId = sequence.current++;
      let playback = Promise.resolve();
      let playbackError: unknown;
      // Gdy awatar skończy mówić, czyta naraz wszystkie zdania, które w tym czasie doszły,
      // zamiast pojedynczych zdań. Dzięki temu synteza widzi szerszy kontekst.
      const pump = () => {
        if (speaking || playbackError || current !== generation.current) return;
        const [chunk, rest] = takeSpeechChunk(
          pending,
          streamDone,
          spoken ? MIN_SPEECH_CHUNK : MIN_FIRST_SPEECH_CHUNK,
        );
        pending = rest;
        const phrase = toSpeechText(chunk);
        if (!phrase) return;
        if (!spoken) log(`Pierwsze zdanie wysłane do awatara po ${elapsed()}`);
        spoken = true;
        speaking = true;
        playback = (async () => {
          try {
            const result = await synthesizer.current!.speakSsmlAsync(toSsml(phrase));
            if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted)
              throw new Error("Nie udało się odtworzyć odpowiedzi awatara.");
          } catch (error) {
            playbackError = error;
            controller.abort();
          } finally {
            speaking = false;
          }
          pump();
        })();
      };
      const finishPlayback = async () => {
        let last: Promise<void>;
        do {
          last = playback;
          await last;
        } while (last !== playback);
      };
      try {
        for await (const fragment of readChatStream(response)) {
          if (current !== generation.current) return;
          if (!answer) log(`Pierwszy fragment odpowiedzi AI po ${elapsed()}`);
          answer += fragment;
          pending += fragment;
          setMessages((prev) => {
            const existing = prev.some((message) => message.id === answerId);
            return existing
              ? prev.map((message) => message.id === answerId ? { ...message, text: answer } : message)
              : [...prev, { id: answerId, role: "anna", text: answer, time: clock().slice(0, 5) }];
          });
          pump();
        }
      } catch (error) {
        await finishPlayback();
        throw playbackError ?? error;
      }
      if (!answer.trim()) throw new Error("Azure OpenAI zwróciło pustą odpowiedź.");
      streamDone = true;
      pump();
      await finishPlayback();
      if (playbackError) throw playbackError;
      if (current !== generation.current) return;
      history.current = [...next, { role: "assistant", content: answer }];
      setStatus(listening.current ? "Słucham" : "Gotowy");
    } catch (error) {
      if (current === generation.current) {
        log(error instanceof Error ? error.message : "Nie udało się uzyskać odpowiedzi.", "error");
        setStatus(listening.current ? "Słucham" : "Gotowy");
      }
    } finally {
      if (current === generation.current) {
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
