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
const streamed = (text: string) =>
  new Response(
    `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`,
  );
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
    speakSsmlAsync = (ssml: string) =>
      mocks.speak(ssml.match(/<mstts:express-as[^>]*>(.*)<\/mstts:express-as>/)?.[1]);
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
    mocks.chat.mockResolvedValue(streamed("Odpowiedź"));
    mocks.speak.mockResolvedValue({ reason: 1 });
  });
  it("łączy sesję, wysyła pytanie, odtwarza odpowiedź i zwalnia zasoby", async () => {
    const { result, unmount } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.status).toBe("ready");
    act(() => result.current.send("Pytanie"));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(mocks.chat).toHaveBeenCalledWith({
      data: [{ role: "user", content: "Pytanie" }],
      signal: expect.any(AbortSignal),
    });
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
    expect(result.current.status).toBe("error");
    expect(result.current.events[0]?.text).toBe("Brak konfiguracji");
  });
  it("zachowuje sesję awatara po błędzie odpowiedzi i pozwala spróbować ponownie", async () => {
    mocks.chat.mockRejectedValueOnce(new Error("Błąd Azure OpenAI"));
    const { result } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    act(() => result.current.send("Cześć"));
    await waitFor(() => expect(result.current.events[0]?.text).toBe("Błąd Azure OpenAI"));
    expect(result.current.status).toBe("ready");
    expect(mocks.closeAvatar).not.toHaveBeenCalled();
    act(() => result.current.send("Ponownie"));
    await waitFor(() => expect(mocks.speak).toHaveBeenCalledWith("Odpowiedź"));
  });
  it("czyta pierwsze zdanie od razu, a kolejne krótkie zdania łączy w jeden fragment", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const encoder = new TextEncoder();
    const chunk = (content: string) =>
      encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
    const first = "Pierwsze zdanie jest dość krótkie. ";
    const second = "Drugie zdanie też. ";
    const third =
      "Trzecie zdanie dopełnia dalszą część odpowiedzi tak, że razem z drugim przekraczają minimalną długość. ";
    mocks.chat.mockResolvedValue(
      new Response(
        new ReadableStream({
          start(controller) {
            stream = controller;
          },
        }),
      ),
    );
    const { result } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    act(() => result.current.send("Cześć"));
    act(() => stream.enqueue(chunk(first)));
    await waitFor(() => expect(mocks.speak).toHaveBeenCalledWith(first.trim()));
    act(() => stream.enqueue(chunk(second)));
    await waitFor(() => expect(result.current.messages.at(-1)?.text).toBe(first + second));
    expect(mocks.speak).toHaveBeenCalledTimes(1);
    act(() => stream.enqueue(chunk(third)));
    await waitFor(() => expect(mocks.speak).toHaveBeenCalledWith((second + third).trim()));
    act(() => {
      stream.enqueue(chunk("Koniec."));
      stream.enqueue(encoder.encode("data: [DONE]\n\n"));
      stream.close();
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(mocks.speak.mock.calls.map((call) => call[0])).toEqual([
      first.trim(),
      (second + third).trim(),
      "Koniec.",
    ]);
  });
  it("anuluje żądanie po rozłączeniu sesji", async () => {
    mocks.chat.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("Przerwano")));
        }),
    );
    const { result } = renderHook(() => useTrainingSession());
    await act(async () => {
      await result.current.connect();
    });
    act(() => result.current.send("Cześć"));
    const signal = mocks.chat.mock.calls[0]![0].signal as AbortSignal;
    act(() => result.current.disconnect());
    expect(signal.aborted).toBe(true);
    expect(result.current.status).toBe("disconnected");
  });
});
