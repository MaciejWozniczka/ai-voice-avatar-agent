import { describe, expect, it } from "vitest";
import { readChatStream } from "./chat-stream";

describe("strumień odpowiedzi", () => {
  it("odczytuje zdarzenia podzielone między pakiety", async () => {
    const encoder = new TextEncoder();
    const response = new Response(
      new ReadableStream({
        start(controller) {
          for (const part of [
            'data: {"choices":[{"delta":{"content":"Cze',
            'ść"}}]}\r\n\r\ndata: [DO',
            "NE]\r\n\r\n",
          ])
            controller.enqueue(encoder.encode(part));
          controller.close();
        },
      }),
    );
    const fragments: string[] = [];
    for await (const fragment of readChatStream(response)) fragments.push(fragment);
    expect(fragments).toEqual(["Cześć"]);
  });

  it("zgłasza przerwany strumień", async () => {
    const response = new Response('data: {"choices":[{"delta":{"content":"Cześć"}}]}\n\n');
    await expect(async () => {
      for await (const _fragment of readChatStream(response)) {
        /* consume */
      }
    }).rejects.toThrow(/strumień/i);
  });
});
