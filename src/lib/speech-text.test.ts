import { describe, expect, it } from "vitest";
import {
  MIN_FIRST_SPEECH_CHUNK,
  MIN_SPEECH_CHUNK,
  takeSpeechChunk,
  toSpeechText,
  toSsml,
} from "./speech-text";

describe("takeSpeechChunk", () => {
  it("czeka, aż pełne zdania osiągną minimalną długość", () => {
    expect(takeSpeechChunk("Krótkie zdanie. Kolejne", false)).toEqual([
      "",
      "Krótkie zdanie. Kolejne",
    ]);
  });
  it("oddaje wszystkie pełne zdania i zostawia niedokończone", () => {
    const sentences = "To jest zdanie testowe. ".repeat(Math.ceil(MIN_SPEECH_CHUNK / 20));
    const [chunk, rest] = takeSpeechChunk(`${sentences}Niedokończ`, false);
    expect(chunk).toBe(sentences.trimEnd());
    expect(rest).toBe(" Niedokończ");
  });
  it("nie dzieli na numerach listy", () => {
    const text = `${"a".repeat(MIN_SPEECH_CHUNK)}\n1. Punkt`;
    expect(takeSpeechChunk(text, false)).toEqual(["", text]);
  });
  it("z mniejszym progiem oddaje już pierwsze zdanie", () => {
    expect(
      takeSpeechChunk("Pierwsze pełne zdanie odpowiedzi. Kolejne", false, MIN_FIRST_SPEECH_CHUNK),
    ).toEqual(["Pierwsze pełne zdanie odpowiedzi.", " Kolejne"]);
  });
  it("po końcu strumienia oddaje cały bufor", () => {
    expect(takeSpeechChunk("Krótko", true)).toEqual(["Krótko", ""]);
  });
});

describe("toSsml", () => {
  it("ustawia głos, język i styl oraz escapuje znaki XML", () => {
    expect(toSsml("A & B <C>", "glos", "educational")).toBe(
      '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="pl-PL">' +
        '<voice name="glos"><mstts:express-as style="educational">A &amp; B &lt;C&gt;</mstts:express-as></voice></speak>',
    );
  });
  it("pomija styl, gdy jest pusty", () => {
    expect(toSsml("Tekst", "glos", "")).toContain('<voice name="glos">Tekst</voice>');
  });
});

describe("toSpeechText", () => {
  it("usuwa formatowanie Markdown", () => {
    expect(
      toSpeechText(
        "## Model SBI\n**Sytuacja** i `zachowanie`. Zobacz [opis](https://example.com).",
      ),
    ).toBe("Model SBI. Sytuacja i zachowanie. Zobacz opis.");
  });
  it("zamienia punkty listy na zdania z pauzą", () => {
    expect(toSpeechText("Kroki:\n- sytuacja\n- zachowanie\n1. wpływ")).toBe(
      "Kroki: sytuacja. zachowanie. wpływ",
    );
  });
  it("zostawia zwykły tekst bez zmian", () => {
    expect(toSpeechText("Odpowiedź")).toBe("Odpowiedź");
  });
});
