import { describe, expect, it } from "vitest";
import { canSend, exampleAnswer, exampleMetrics, initialMessages } from "./training-session";
describe("lokalna sesja demonstracyjna", () => {
  it("nie wysyła pytań w nieaktywnej sesji", () => {
    for (const status of ["Rozłączono", "Łączenie", "Odpowiadam", "Błąd"] as const)
      expect(canSend(status)).toBe(false);
    expect(canSend("Gotowy")).toBe(true);
    expect(canSend("Słucham")).toBe(true);
  });
  it("zawiera polską rozmowę o feedbacku", () => {
    expect(initialMessages).toHaveLength(3);
    expect(initialMessages[1]?.text).toContain("trudny feedback");
    expect(exampleAnswer("Pokaż przykład SBI")).toContain("sytuacja");
  });
  it("sumuje przykładowe opóźnienia", () => {
    expect(exampleMetrics[3]?.value).toBe(180 + 640 + 320);
  });
});
