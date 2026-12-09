import { useEffect, useRef, useState } from "react";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";
import { getChatResponse, getSpeechSession } from "@/lib/azure-functions";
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
      speechConfig.speechSynthesisVoiceName = "pl-PL-ZofiaNeural";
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
        new SpeechSDK.AvatarConfig("lisa", "casual-sitting", new SpeechSDK.AvatarVideoFormat()),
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
    try {
      const answer = await getChatResponse({ data: next });
      if (current !== generation.current) return;
      history.current = [...next, { role: "assistant", content: answer }];
      setMessages((prev) => [
        ...prev,
        { id: sequence.current++, role: "anna", text: answer, time: clock().slice(0, 5) },
      ]);
      const result = await synthesizer.current!.speakTextAsync(answer);
      if (current !== generation.current) return;
      if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted)
        throw new Error("Nie udało się odtworzyć odpowiedzi awatara.");
      setStatus(listening.current ? "Słucham" : "Gotowy");
    } catch (error) {
      if (current === generation.current) fail(error);
    } finally {
      if (current === generation.current) busy.current = false;
    }
  };
  const send = (text: string) => {
    if (canSend(status)) void sendMessage(text);
  };
  return { status, muted, messages, events, stream, connect, disconnect, start, toggleMute, send };
}
export type TrainingSession = ReturnType<typeof useTrainingSession>;
