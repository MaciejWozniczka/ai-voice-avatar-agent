import { z } from "zod";

/** Dane przekaźnika TURN zwracane przez Azure Speech dla połączenia WebRTC z awatarem. */
export const relayCredentialsSchema = z.object({
  Urls: z.array(z.string()),
  Username: z.string(),
  Password: z.string(),
});

export type SpeechSession = {
  token: string;
  region: string;
  relay: z.infer<typeof relayCredentialsSchema>;
};
