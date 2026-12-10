import { createServerFn } from "@tanstack/react-start";
import { issueSpeechSession, streamChatCompletion } from "./azure.server";
import { chatHistorySchema } from "./chat";

/** Krótkotrwały token Azure Speech i dane przekaźnika WebRTC dla awatara. */
export const getSpeechSession = createServerFn({ method: "POST" }).handler(() =>
  issueSpeechSession(),
);

/** Strumieniuje odpowiedź Azure OpenAI jako text/event-stream. */
export const getChatResponse = createServerFn({ method: "POST" })
  .validator(chatHistorySchema)
  .handler(async ({ data }) => {
    const body = await streamChatCompletion(data);
    return new Response(body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  });
