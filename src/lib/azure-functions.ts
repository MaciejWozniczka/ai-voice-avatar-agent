import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const messagesSchema = z
  .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(1500) }))
  .min(1)
  .max(20);

export const getSpeechSession = createServerFn({ method: "POST" }).handler(async () => {
  const region = process.env["AZURE_SPEECH_REGION"];
  const key = process.env["AZURE_SPEECH_KEY"];
  if (!region || !key || !/^[a-z0-9]+$/.test(region))
    throw new Error("Brak konfiguracji Azure Speech na serwerze.");
  const headers = { "Ocp-Apim-Subscription-Key": key };
  const [tokenResponse, relayResponse] = await Promise.all([
    fetch(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      method: "POST",
      headers,
    }),
    fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/avatar/relay/token/v1`, {
      headers,
    }),
  ]);
  if (!tokenResponse.ok || !relayResponse.ok)
    throw new Error("Nie udało się uzyskać dostępu do Azure Speech.");
  const relay = (await relayResponse.json()) as {
    Urls: string[];
    Username: string;
    Password: string;
  };
  return { token: await tokenResponse.text(), region, relay };
});

export const getChatResponse = createServerFn({ method: "POST" })
  .validator((data: unknown) => messagesSchema.parse(data))
  .handler(async ({ data }) => {
    const endpoint = process.env["AZURE_OPENAI_ENDPOINT"];
    const deployment = process.env["AZURE_OPENAI_DEPLOYMENT"];
    const key = process.env["AZURE_OPENAI_KEY"];
    if (!endpoint || !deployment || !key)
      throw new Error("Brak konfiguracji Azure OpenAI na serwerze.");
    const url = new URL(
      `/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=2025-04-01-preview`,
      endpoint,
    );
    if (url.protocol !== "https:") throw new Error("Adres Azure OpenAI musi używać HTTPS.");
    // Modele rozumujące (np. gpt-5-mini) domyślnie „myślą” kilka sekund przed pierwszym słowem.
    // "minimal" skraca czas do pierwszego tokenu z ok. 3 s do ok. 0,5 s.
    // Dla modeli bez rozumowania (np. gpt-4o) ustaw AZURE_OPENAI_REASONING_EFFORT na pustą wartość.
    const reasoningEffort = process.env["AZURE_OPENAI_REASONING_EFFORT"] ?? "minimal";
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": key },
      body: JSON.stringify({
        stream: true,
        ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
        messages: [
          {
            role: "system",
            content:
              "Jesteś Kasią, polskojęzyczną asystentką szkoleniową. Pomagasz ćwiczyć udzielanie konstruktywnego feedbacku. " +
              "Twoje odpowiedzi są odczytywane na głos przez awatara, więc mów jak w swobodnej rozmowie: " +
              "używaj krótkich, prostych zdań i języka mówionego. Nie używaj list, nagłówków, pogrubień, emoji ani żadnego formatowania. " +
              "Liczby, daty i skróty zapisuj słownie. Odpowiadaj zwięźle, zwykle w dwóch do czterech zdaniach.",
          },
          ...data,
        ],
      }),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403)
        throw new Error("Azure OpenAI odrzuciło dostęp. Sprawdź klucz i adres zasobu.");
      throw new Error(`Nie udało się uzyskać odpowiedzi Azure OpenAI (HTTP ${response.status}).`);
    }
    if (!response.body) throw new Error("Azure OpenAI nie zwróciło strumienia odpowiedzi.");
    return new Response(response.body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  });
