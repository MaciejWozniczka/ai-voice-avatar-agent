import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";
import { AVATAR_CHARACTER, AVATAR_STYLE, AVATAR_VOICE, SPEECH_LANGUAGE } from "./avatar-config";
import type { SpeechSession } from "./speech-session";
import { toSsml } from "./speech-text";

export type AvatarConnection = {
  speechConfig: SpeechSDK.SpeechConfig;
  peer: RTCPeerConnection;
  synthesizer: SpeechSDK.AvatarSynthesizer;
  /** Zestawia strumień WebRTC z awatarem. */
  start: () => Promise<void>;
  /** Czyta tekst głosem awatara i czeka na koniec wypowiedzi. */
  speak: (text: string) => Promise<void>;
  setToken: (token: string) => void;
  close: () => void;
};

type AvatarHandlers = {
  onStream: (stream: MediaStream) => void;
  onConnectionFailed: () => void;
};

/**
 * Tworzy (jeszcze nieuruchomione) połączenie z awatarem Azure. Zasoby powstają synchronicznie,
 * aby wywołujący mógł je zwolnić przez close() także wtedy, gdy start() wciąż trwa.
 */
export function createAvatarConnection(
  session: SpeechSession,
  handlers: AvatarHandlers,
): AvatarConnection {
  const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(session.token, session.region);
  speechConfig.speechSynthesisVoiceName = AVATAR_VOICE;
  speechConfig.speechRecognitionLanguage = SPEECH_LANGUAGE;

  const peer = new RTCPeerConnection({
    iceServers: [
      {
        urls: session.relay.Urls,
        username: session.relay.Username,
        credential: session.relay.Password,
      },
    ],
  });
  const media = new MediaStream();
  peer.ontrack = (event) => {
    media.addTrack(event.track);
    handlers.onStream(new MediaStream(media.getTracks()));
  };
  peer.onconnectionstatechange = () => {
    if (peer.connectionState === "failed") handlers.onConnectionFailed();
  };
  peer.addTransceiver("video", { direction: "sendrecv" });
  peer.addTransceiver("audio", { direction: "sendrecv" });

  const synthesizer = new SpeechSDK.AvatarSynthesizer(
    speechConfig,
    new SpeechSDK.AvatarConfig(AVATAR_CHARACTER, AVATAR_STYLE, new SpeechSDK.AvatarVideoFormat()),
  );

  return {
    speechConfig,
    peer,
    synthesizer,
    async start() {
      const result = await synthesizer.startAvatarAsync(peer);
      if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted)
        throw new Error("Nie udało się uruchomić awatara Azure.");
    },
    async speak(text) {
      const result = await synthesizer.speakSsmlAsync(toSsml(text));
      if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted)
        throw new Error("Nie udało się odtworzyć odpowiedzi awatara.");
    },
    setToken(token) {
      synthesizer.authorizationToken = token;
    },
    close() {
      synthesizer.close();
      peer.close();
    },
  };
}

type RecognizerHandlers = {
  onRecognized: (text: string) => void;
  onError: () => void;
};

export function createSpeechRecognizer(
  speechConfig: SpeechSDK.SpeechConfig,
  handlers: RecognizerHandlers,
): SpeechSDK.SpeechRecognizer {
  const recognizer = new SpeechSDK.SpeechRecognizer(
    speechConfig,
    SpeechSDK.AudioConfig.fromDefaultMicrophoneInput(),
  );
  recognizer.recognized = (_sender, event) => {
    if (event.result.reason === SpeechSDK.ResultReason.RecognizedSpeech && event.result.text)
      handlers.onRecognized(event.result.text);
  };
  recognizer.canceled = (_sender, event) => {
    if (event.reason === SpeechSDK.CancellationReason.Error) handlers.onError();
  };
  return recognizer;
}

/** Owija callbackowe API rozpoznawania w obietnicę. */
export function startRecognition(recognizer: SpeechSDK.SpeechRecognizer): Promise<void> {
  return new Promise((resolve, reject) =>
    recognizer.startContinuousRecognitionAsync(resolve, (error) => reject(new Error(error))),
  );
}

export function stopRecognition(recognizer: SpeechSDK.SpeechRecognizer): Promise<void> {
  return new Promise((resolve, reject) =>
    recognizer.stopContinuousRecognitionAsync(resolve, (error) => reject(new Error(error))),
  );
}
