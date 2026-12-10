export type SessionStatus =
  "Rozłączono" | "Łączenie" | "Gotowy" | "Słucham" | "Odpowiadam" | "Błąd";
export type Message = { id: number; role: "anna" | "user"; text: string; time: string };
export const exampleMetrics = [
  { label: "Rozpoznawanie mowy", value: 180, width: "speech" },
  { label: "Odpowiedź AI", value: 640, width: "ai" },
  { label: "Uruchomienie awatara", value: 320, width: "avatar" },
  { label: "Całkowity czas odpowiedzi", value: 1140, width: "total" },
] as const;
export const initialMessages: Message[] = [
  {
    id: 1,
    role: "anna",
    text: "Cześć! Jestem Kasia, Twoja asystentka szkoleniowa. Dziś porozmawiamy o tym, jak udzielać konstruktywnego feedbacku. Od czego chcesz zacząć?",
    time: "10:24",
  },
  {
    id: 2,
    role: "user",
    text: "Jak przekazać trudny feedback, żeby nie zniechęcić drugiej osoby?",
    time: "10:24",
  },
  {
    id: 3,
    role: "anna",
    text: "Warto zacząć od konkretnej sytuacji, zamiast oceniać osobę. Pomocny jest model SBI: sytuacja, zachowanie i wpływ. Chcesz przećwiczyć go na przykładzie?",
    time: "10:25",
  },
];
export function canSend(status: SessionStatus) {
  return status === "Gotowy" || status === "Słucham";
}
export function exampleAnswer(question: string): string {
  if (/przykład|przyklad|sbi/i.test(question))
    return "Oto przykład modelu SBI: „Na wczorajszym spotkaniu (sytuacja) przerwałeś koleżance, gdy przedstawiała pomysł (zachowanie). Nie mogła dokończyć, więc straciliśmy szansę na poznanie jej propozycji (wpływ)”. Na koniec zapytaj: „Jak Ty to widzisz?”.";
  if (/pozytyw|pochwa/i.test(question))
    return "Pozytywny feedback również powinien być konkretny. Powiedz: „W Twojej prezentacji jasno podsumowałaś kolejne kroki. Dzięki temu zespół wie, co robić dalej”. W ten sposób pokazujesz, jakie zachowanie warto powtarzać.";
  return "Zacznij od faktów i opisz konkretne zachowanie, a następnie jego wpływ. Unikaj uogólnień takich jak „zawsze” i „nigdy”. Daj drugiej osobie przestrzeń na odpowiedź i wspólnie ustalcie następny krok. Czy chcesz przećwiczyć przykładową sytuację?";
}
