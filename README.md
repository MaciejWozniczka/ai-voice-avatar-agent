# ai-voice-avatar-agent

## Rozmowa z awatarem Azure

Aplikacja używa Azure Speech do rozpoznawania mowy i strumienia awatara WebRTC oraz Azure OpenAI do generowania odpowiedzi. Wymaga zasobu Speech z obsługą awatarów w wybranym regionie i wdrożonego modelu czatu Azure OpenAI. Domyślna postać to `celine` (bez stylu), a głos to `pl-PL-Harper:MAI-Voice-2.1-Flash` (Preview) w stylu `educational`.

Skopiuj `.env.example` do `.env` i uzupełnij wartości po stronie serwera:

- `AZURE_SPEECH_REGION` i `AZURE_SPEECH_KEY` — region i klucz Azure Speech.
- `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY` i `AZURE_OPENAI_DEPLOYMENT` — adres zasobu, klucz i nazwa wdrożenia modelu Azure OpenAI.

Uruchom `bun install`, a następnie `bun run dev`. Po połączeniu wybierz „Rozpocznij rozmowę” i zezwól przeglądarce na dostęp do mikrofonu; pytania można także wpisywać. Klucze pozostają na serwerze, a przeglądarka otrzymuje krótkotrwały token Speech i dane połączenia WebRTC. Do odtwarzania i mikrofonu może być wymagany localhost lub HTTPS oraz obsługa WebRTC w przeglądarce.

To prototyp bez logowania i limitów dostępu. Przed wystawieniem aplikacji publicznie należy zabezpieczyć funkcje serwerowe, aby uniemożliwić nieuprawnione korzystanie z zasobów Azure. Materiały szkoleniowe nie są podłączone jako baza wiedzy — kontekst rozmowy pochodzi z instrukcji systemowej.

## Skrypty

- `bun run dev` — serwer deweloperski.
- `bun run build` — build produkcyjny.
- `bun run check` — typy (`tsc`), lint (ESLint + Prettier) i testy (Vitest).
- `bun run format` — formatowanie całego projektu.

## Struktura

- `src/routes/` — trasy TanStack Router (`__root.tsx` to szkielet dokumentu i `<head>`).
- `src/components/training/` — panele interfejsu i hook `useTrainingSession`, który zarządza sesją.
- `src/lib/azure-functions.ts` — funkcje serwerowe wywoływane z przeglądarki.
- `src/lib/azure.server.ts` — kod tylko dla serwera: konfiguracja z `process.env` i wywołania Azure.
- `src/lib/assistant-prompt.ts` — instrukcja systemowa asystentki (rola i styl odpowiedzi).
- `src/lib/azure-avatar.ts`, `speech-queue.ts`, `speech-text.ts` — połączenie z awatarem, kolejka odtwarzania i przygotowanie tekstu do syntezy.
- `src/lib/avatar-config.ts` — postać, głos i język awatara.
