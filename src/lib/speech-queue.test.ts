import { describe, expect, it, vi } from "vitest";
import { SpeechQueue } from "./speech-queue";

describe("SpeechQueue", () => {
  it("czyta pierwsze zdanie od razu, a resztę po zakończeniu strumienia", async () => {
    const speak = vi.fn().mockResolvedValue(undefined);
    const onFirstPhrase = vi.fn();
    const queue = new SpeechQueue({ speak, onFirstPhrase });

    queue.push("Pierwsze zdanie jest dość krótkie. Drugie");
    queue.push(" zdanie.");
    queue.finish();
    await queue.drain();

    expect(speak.mock.calls.map((call) => call[0])).toEqual([
      "Pierwsze zdanie jest dość krótkie.",
      "Drugie zdanie.",
    ]);
    expect(onFirstPhrase).toHaveBeenCalledTimes(1);
  });

  it("zatrzymuje się po błędzie odtwarzania i zgłasza go w drain()", async () => {
    const failure = new Error("Synteza nie działa");
    const speak = vi.fn().mockRejectedValue(failure);
    const onError = vi.fn();
    const queue = new SpeechQueue({ speak, onError });

    queue.push("Pierwsze zdanie jest dość krótkie. ");
    queue.push("Drugie zdanie.");
    queue.finish();

    await expect(queue.drain()).rejects.toBe(failure);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("nic nie czyta po przerwaniu sygnału", async () => {
    const speak = vi.fn().mockResolvedValue(undefined);
    const controller = new AbortController();
    const queue = new SpeechQueue({ speak, signal: controller.signal });

    controller.abort();
    queue.push("Zdanie, którego nikt nie usłyszy.");
    queue.finish();
    await queue.drain();

    expect(speak).not.toHaveBeenCalled();
  });
});
