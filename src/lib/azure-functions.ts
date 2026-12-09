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
      `/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=2024-10-21`,
      endpoint,
    );
    if (url.protocol !== "https:") throw new Error("Adres Azure OpenAI musi używać HTTPS.");
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": key },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content:
              "Jesteś Anną, polskojęzyczną asystentką szkoleniową. Pomagasz ćwiczyć udzielanie konstruktywnego feedbacku. Odpowiadaj zwięźle i naturalnie.",
          },
          ...data,
        ],
      }),
    });
    if (!response.ok) throw new Error("Nie udało się uzyskać odpowiedzi Azure OpenAI.");
    const result = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const answer = result.choices?.[0]?.message?.content;
    if (!answer) throw new Error("Azure OpenAI zwróciło pustą odpowiedź.");
    return answer;
  });
