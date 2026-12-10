import { z } from "zod";

/** Maksymalna długość pojedynczej wiadomości (wspólna dla formularza i walidacji serwera). */
export const MAX_MESSAGE_LENGTH = 1500;
/** Maksymalna liczba wiadomości historii wysyłanych do modelu w jednym żądaniu. */
export const MAX_HISTORY_MESSAGES = 20;

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(MAX_MESSAGE_LENGTH),
});

export const chatHistorySchema = z.array(chatMessageSchema).min(1).max(MAX_HISTORY_MESSAGES);

export type ChatRole = z.infer<typeof chatMessageSchema>["role"];
export type ChatMessage = z.infer<typeof chatMessageSchema>;
