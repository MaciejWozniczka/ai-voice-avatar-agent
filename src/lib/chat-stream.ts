export async function* readChatStream(response: Response): AsyncGenerator<string> {
  if (!response.body) throw new Error("Brak strumienia odpowiedzi Azure OpenAI.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let complete = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += value ?? "";
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      if (done && buffer) lines.push(buffer);
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") {
          complete = true;
          break;
        }
        const event = JSON.parse(data) as {
          error?: { code?: string };
          choices?: { delta?: { content?: string }; finish_reason?: string | null }[];
        };
        if (event.error || event.choices?.[0]?.finish_reason === "content_filter")
          throw new Error("Azure OpenAI przerwało generowanie odpowiedzi.");
        const text = event.choices?.[0]?.delta?.content;
        if (text) yield text;
      }
      if (complete || done) break;
    }
    if (!complete) throw new Error("Strumień odpowiedzi Azure OpenAI został przerwany.");
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}
