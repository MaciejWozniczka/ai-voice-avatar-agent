import { z } from "zod";
import { ASSISTANT_SYSTEM_PROMPT } from "./assistant-prompt";
import type { ChatMessage } from "./chat";
import { relayCredentialsSchema, type SpeechSession } from "./speech-session";

// Moduł tylko dla serwera: korzysta z kluczy Azure z process.env.

const AZURE_OPENAI_API_VERSION = "2025-04-01-preview";

const speechEnvSchema = z.object({
  AZURE_SPEECH_REGION: z.string().regex(/^[a-z0-9]+$/),
  AZURE_SPEECH_KEY: z.string().min(1),
});

const openAiEnvSchema = z.object({
  AZURE_OPENAI_ENDPOINT: z.url({ protocol: /^https$/ }),
  AZURE_OPENAI_KEY: z.string().min(1),
  AZURE_OPENAI_DEPLOYMENT: z.string().min(1),
  // Modele rozumujące (np. gpt-5-mini) domyślnie „myślą” kilka sekund przed pierwszym słowem.
  // "minimal" skraca czas do pierwszego tokenu z ok. 3 s do ok. 0,5 s.
  // Dla modeli bez rozumowania (np. gpt-4o) ustaw pustą wartość.
  AZURE_OPENAI_REASONING_EFFORT: z.string().default("minimal"),
});

function readEnv<T extends z.ZodType>(schema: T, message: string): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) throw new Error(message);
  return result.data;
}

export async function issueSpeechSession(): Promise<SpeechSession> {
  const { AZURE_SPEECH_REGION: region, AZURE_SPEECH_KEY: key } = readEnv(
    speechEnvSchema,
    "Brak konfiguracji Azure Speech na serwerze.",
  );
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
  const relay = relayCredentialsSchema.parse(await relayResponse.json());
  return { token: await tokenResponse.text(), region, relay };
}

/** Zwraca strumień SSE z odpowiedzią modelu (format Chat Completions). */
export async function streamChatCompletion(
  history: ChatMessage[],
): Promise<ReadableStream<Uint8Array>> {
  const env = readEnv(openAiEnvSchema, "Brak lub błędna konfiguracja Azure OpenAI na serwerze.");
  const url = new URL(
    `/openai/deployments/${encodeURIComponent(env.AZURE_OPENAI_DEPLOYMENT)}/chat/completions`,
    env.AZURE_OPENAI_ENDPOINT,
  );
  url.searchParams.set("api-version", AZURE_OPENAI_API_VERSION);
  const reasoningEffort = env.AZURE_OPENAI_REASONING_EFFORT;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-key": env.AZURE_OPENAI_KEY },
    body: JSON.stringify({
      stream: true,
      ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
      messages: [{ role: "system", content: ASSISTANT_SYSTEM_PROMPT }, ...history],
    }),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw new Error("Azure OpenAI odrzuciło dostęp. Sprawdź klucz i adres zasobu.");
    throw new Error(`Nie udało się uzyskać odpowiedzi Azure OpenAI (HTTP ${response.status}).`);
  }
  if (!response.body) throw new Error("Azure OpenAI nie zwróciło strumienia odpowiedzi.");
  return response.body;
}
