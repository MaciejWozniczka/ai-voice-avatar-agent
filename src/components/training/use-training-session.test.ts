import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useTrainingSession } from "./use-training-session";

const mocks = vi.hoisted(() => ({
  credentials: vi.fn(),
  chat: vi.fn(),
  closeAvatar: vi.fn(),
  closeRecognizer: vi.fn(),
  speak: vi.fn(),
}));
vi.mock("@/lib/azure-functions", () => ({
  getSpeechSession: mocks.credentials,
  getChatResponse: mocks.chat,
}));
vi.mock("microsoft-cognitiveservices-speech-sdk", () => ({
  SpeechConfig: { fromAuthorizationToken: () => ({}) },
  AudioConfig: { fromDefaultMicrophoneInput: () => ({}) },
  AvatarVideoFormat: class {},
  AvatarConfig: class {},
  AvatarSynthesizer: class {
    startAvatarAsync() {
      return Promise.resolve({ reason: 1 });
    }
    speakTextAsync = mocks.speak;
    close = mocks.closeAvatar;
  },
  SpeechRecognizer: class {
    startContinuousRecognitionAsync(success: () => void) {
      success();
    }
    stopContinuousRecognitionAsync(success: () => void) {
      success();
    }
    close = mocks.closeRecognizer;
  },
  ResultReason: { SynthesizingAudioCompleted: 1, RecognizedSpeech: 2 },
  CancellationReason: { Error: 1 },
}));

describe("sesja Azure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "RTCPeerConnection",
      class {
        addTransceiver() {}
        close() {}
      },
    );
    vi.stubGlobal(
      "MediaStream",
      class {
        getTracks() {
          return [];
        }
      },
    );
    mocks.credentials.mockResolvedValue({
      token: "token",
      region: "region",
      relay: { Urls: ["turn:test"], Username: "user", Password: "password" },
    });
    mocks.chat.mockResolvedValue("Odpowiedź");
    mocks.speak.mockResolvedValue({ reason: 1 });
  });
  it("łączy sesję, wysyła pytanie, odtwarza odpowiedź i zwalnia zasoby", async () => {
    const { result, unmount } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.status).toBe("Gotowy");
    act(() => result.current.send("Pytanie"));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    await waitFor(() => expect(result.current.status).toBe("Gotowy"));
    expect(mocks.chat).toHaveBeenCalledWith({ data: [{ role: "user", content: "Pytanie" }] });
    expect(mocks.speak).toHaveBeenCalledWith("Odpowiedź");
    act(() => result.current.disconnect());
    expect(mocks.closeAvatar).toHaveBeenCalled();
    expect(mocks.closeRecognizer).toHaveBeenCalled();
    unmount();
  });
  it("pokazuje błąd, gdy nie można pobrać danych sesji", async () => {
    mocks.credentials.mockRejectedValue(new Error("Brak konfiguracji"));
    const { result } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.status).toBe("Błąd");
    expect(result.current.events[0]?.text).toBe("Brak konfiguracji");
  });
});
