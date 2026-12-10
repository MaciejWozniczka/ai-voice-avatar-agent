# Konfiguracja Azure Speech i Microsoft Foundry

Do uruchomienia aplikacji potrzebujesz dwóch usług:

1. **Azure Speech** — rozpoznaje mowę i udostępnia awatara.
2. **Azure OpenAI w Microsoft Foundry** — generuje odpowiedzi Kasi.

Możesz użyć istniejących zasobów, jeśli masz do nich dostęp i spełniają poniższe warunki.

## 1. Utwórz zasób Azure Speech

1. Wejdź do [Azure Portal](https://portal.azure.com/) i wyszukaj **Speech**.
2. Wybierz **Create**.
3. Ustaw subskrypcję i grupę zasobów.
4. Wybierz region obsługujący awatara w czasie rzeczywistym, np. **West Europe** (`westeurope`) albo **Sweden Central** (`swedencentral`).
5. Wybierz plan **Standard S0** i utwórz zasób.
6. Po utworzeniu przejdź do zasobu, a następnie do **Keys and Endpoint**.
7. Skopiuj **Key 1** oraz zapamiętaj identyfikator regionu, np. `westeurope`.

Microsoft podaje, że awatar wymaga obsługiwanego regionu i planu S0 dla samodzielnego zasobu Speech. Region w konfiguracji musi odpowiadać regionowi zasobu. Zobacz [instrukcję Microsoftu](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech-avatar/real-time-synthesis-avatar) i [listę regionów](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/regions?tabs=voice-live).

Nie musisz tworzyć własnego awatara. Aplikacja korzysta obecnie ze standardowej postaci **Celine** (bez stylu), z polskim głosem `pl-PL-Harper:MAI-Voice-2.1-Flash` (Preview) w stylu `educational`.

## 2. Wdróż model w Microsoft Foundry

1. Wejdź do [Microsoft Foundry](https://ai.azure.com/) i zaloguj się na konto powiązane z subskrypcją Azure.
2. Utwórz zasób i projekt Foundry albo otwórz istniejący.
3. Przejdź do **Models + endpoints**.
4. Wybierz **Deploy model → Deploy base model**.
5. Wybierz model Azure OpenAI obsługujący **Chat Completions**, np. `gpt-4o`.
6. Ustaw **Deployment name**, np. `trainer-chat`, i wybierz **Deploy**.
7. Po zakończeniu wdrożenia otwórz je i skopiuj **endpoint** oraz **API key**.

Dostępność modelu i limitów zależy od regionu oraz subskrypcji. Microsoft opisuje ten proces w [instrukcji wdrażania modelu](https://learn.microsoft.com/en-us/azure/azure-arc/edge-rag/prepare-model-endpoint).

Do konfiguracji aplikacji potrzebny jest **bazowy adres zasobu**, np.:

```text
https://twoj-zasob.openai.azure.com/
```

Jeśli Foundry pokazuje pełny adres z `/openai/deployments/...`, skopiuj tylko część do nazwy hosta. Nazwę wdrożenia podasz osobno.

## 3. Uzupełnij projekt

W katalogu projektu skopiuj plik `.env.example` jako `.env` i wpisz uzyskane wartości:

```env
AZURE_SPEECH_REGION=westeurope
AZURE_SPEECH_KEY=klucz_speech

AZURE_OPENAI_ENDPOINT=https://twoj-zasob.openai.azure.com/
AZURE_OPENAI_KEY=klucz_openai
AZURE_OPENAI_DEPLOYMENT=trainer-chat
```

`trainer-chat` musi być nazwą **wdrożenia**, którą ustawiłeś w Foundry. Region Speech i region modelu nie muszą być takie same.

W PowerShellu możesz utworzyć plik poleceniem:

```powershell
Copy-Item .env.example .env
```

Następnie uruchom aplikację:

```powershell
npm install
npm run dev
```

Otwórz adres pokazany w terminalu, kliknij **Połącz**, a następnie **Rozpocznij rozmowę** i zezwól przeglądarce na dostęp do mikrofonu.

## 4. Jeśli awatar się nie wyświetla

- Sprawdź, czy `AZURE_SPEECH_REGION` odpowiada regionowi zasobu i czy ten region obsługuje awatary.
- Na początek użyj **Edge lub Chrome**. Microsoft wskazuje ograniczenia Firefoksa z domyślnym serwerem ICE.
- W sieci firmowej WebRTC może wymagać dostępu do `relay.communication.microsoft.com` przez UDP 3478 lub TCP 443. Zobacz [wymagania sieciowe Microsoftu](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/text-to-speech-avatar/real-time-synthesis-avatar).
- Sprawdź komunikat w **Historii zdarzeń** na ekranie aplikacji.

Korzystanie z awatara, syntezy mowy i modelu może generować opłaty w Azure. Kluczy z `.env` nie wklejaj do czatu ani nie dodawaj do repozytorium.
