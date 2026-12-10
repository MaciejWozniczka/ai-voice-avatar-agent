import {
  MIN_FIRST_SPEECH_CHUNK,
  MIN_SPEECH_CHUNK,
  takeSpeechChunk,
  toSpeechText,
} from "./speech-text";

export type SpeechQueueOptions = {
  /** Odtwarza jeden fragment; odrzucenie obietnicy zatrzymuje kolejkę. */
  speak: (phrase: string) => Promise<void>;
  /** Przerwany sygnał zatrzymuje wysyłanie kolejnych fragmentów. */
  signal?: AbortSignal;
  onFirstPhrase?: () => void;
  onError?: (error: unknown) => void;
};

/**
 * Zbiera strumieniowany tekst i przekazuje go do syntezy pełnymi zdaniami.
 * Pierwsze zdanie trafia do awatara od razu, a kolejne są łączone w dłuższe fragmenty:
 * gdy awatar skończy mówić, czyta naraz wszystko, co w tym czasie doszło, więc synteza
 * widzi szerszy kontekst i intonacja jest płynniejsza.
 */
export class SpeechQueue {
  private pending = "";
  private final = false;
  private speaking = false;
  private started = false;
  private failed = false;
  private failure: unknown;
  private playback: Promise<void> = Promise.resolve();

  constructor(private readonly options: SpeechQueueOptions) {}

  push(text: string): void {
    this.pending += text;
    this.pump();
  }

  /** Oznacza koniec strumienia: pozostały tekst zostanie przeczytany w całości. */
  finish(): void {
    this.final = true;
    this.pump();
  }

  /** Czeka, aż awatar przeczyta wszystkie fragmenty; zgłasza błąd odtwarzania, jeśli wystąpił. */
  async drain(): Promise<void> {
    let last: Promise<void>;
    do {
      last = this.playback;
      await last;
    } while (last !== this.playback);
    if (this.failed) throw this.failure;
  }

  private pump(): void {
    if (this.speaking || this.failed || this.options.signal?.aborted) return;
    const minLength = this.started ? MIN_SPEECH_CHUNK : MIN_FIRST_SPEECH_CHUNK;
    const [chunk, rest] = takeSpeechChunk(this.pending, this.final, minLength);
    this.pending = rest;
    const phrase = toSpeechText(chunk);
    if (!phrase) return;
    if (!this.started) this.options.onFirstPhrase?.();
    this.started = true;
    this.speaking = true;
    this.playback = this.options
      .speak(phrase)
      .catch((error: unknown) => {
        this.failed = true;
        this.failure = error;
        this.options.onError?.(error);
      })
      .finally(() => {
        this.speaking = false;
        this.pump();
      });
  }
}
