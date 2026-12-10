import {
  AudioLines,
  CircleHelp,
  Maximize2,
  Mic,
  MicOff,
  Play,
  Plug,
  Unplug,
  UserRound,
  Video,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { canConnect, isConnected, STATUS_LABELS } from "@/lib/training-session";
import { cn } from "@/lib/utils";
import type { TrainingSession } from "./use-training-session";

export function AvatarPanel({ session }: { session: TrainingSession }) {
  const mediaRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [expanded, setExpanded] = useState(false);
  const active = isConnected(session.status);
  const responding = session.status === "responding";

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = session.stream;
  }, [session.stream]);

  // Pełny ekran, a gdy przeglądarka go nie obsługuje — powiększenie w obrębie strony.
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await mediaRef.current?.requestFullscreen();
    } catch {
      setExpanded((value) => !value);
    }
  };
  return (
    <section className="avatar-panel">
      <div className="section-heading">
        <div className="heading-icon">
          <Video size={17} />
        </div>
        <h2>Twój awatar szkoleniowy</h2>
      </div>
      <div ref={mediaRef} className={cn("avatar-video", expanded && "video-expanded")}>
        {session.stream ? (
          <video ref={videoRef} className="avatar-image" autoPlay playsInline />
        ) : (
          <div className="avatar-placeholder" aria-label="Awatar Kasi" role="img">
            <UserRound size={100} strokeWidth={1} />
          </div>
        )}
        <div className="video-top">
          <span className="video-demo">
            <span className="demo-dot" /> Awatar Azure
          </span>
          <Button
            variant="media"
            size="icon"
            title="Powiększ widok awatara"
            aria-label="Powiększ widok awatara"
            onClick={toggleFullscreen}
          >
            <Maximize2 />
          </Button>
        </div>
        <div className="video-bottom">
          <div>
            <div className="avatar-name">Kasia</div>
            <div className="avatar-role">Asystentka szkoleniowa AI</div>
          </div>
          <span className="video-status">
            <span className={cn("status-dot", active && "connected")} />
            {responding
              ? STATUS_LABELS.responding
              : active
                ? "Połączono"
                : STATUS_LABELS[session.status]}
          </span>
        </div>
        {responding && (
          <div className="speaking-indicator">
            <AudioLines size={20} />
            <span>Kasia przygotowuje odpowiedź…</span>
          </div>
        )}
      </div>
      <div className="avatar-caption">
        <Video size={14} />
        <span>Strumień wideo Azure Speech</span>
        <span className="caption-quality">Podgląd awatara</span>
      </div>
      <div className="controls">
        <Button
          className="connect-button"
          onClick={session.connect}
          disabled={!canConnect(session.status)}
        >
          <Plug />
          {session.status === "connecting" ? "Łączenie…" : "Połącz"}
        </Button>
        <Button variant="outline" onClick={session.start} disabled={session.status !== "ready"}>
          <Play />
          Rozpocznij rozmowę
        </Button>
        <Button variant="outline" onClick={session.toggleMute} disabled={!active}>
          {session.muted ? <MicOff /> : <Mic />}
          {session.muted ? "Włącz mikrofon" : "Wycisz"}
        </Button>
        <Button
          variant="disconnect"
          onClick={session.disconnect}
          disabled={session.status === "disconnected"}
        >
          <Unplug />
          Rozłącz
        </Button>
      </div>
      <div className="microphone-state">
        <span className={cn("status-dot", active && !session.muted && "connected")} />
        {session.muted
          ? "Mikrofon wyciszony"
          : active
            ? "Mikrofon włączony"
            : "Mikrofon nieaktywny"}
      </div>
      <div className="session-note">
        <CircleHelp size={17} />
        <p>
          To przestrzeń do ćwiczeń. Zadawaj pytania, poznawaj dobre praktyki
          <br className="desktop-break" /> i rozwijaj umiejętność udzielania feedbacku.
        </p>
      </div>
    </section>
  );
}
