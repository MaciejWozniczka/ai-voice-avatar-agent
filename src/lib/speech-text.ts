// Polski głos MAI (Preview) ze stylem „educational”. Dostępne głosy i ich style dla regionu
// zwraca endpoint https://<region>.tts.speech.microsoft.com/cognitiveservices/voices/list
export const AVATAR_VOICE = "pl-PL-Harper:MAI-Voice-2.1-Flash";
export const AVATAR_VOICE_STYLE = "educational";

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function toSsml(text: string, voice = AVATAR_VOICE, style = AVATAR_VOICE_STYLE): string {
  const body = escapeXml(text);
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="pl-PL">` +
    `<voice name="${voice}">` +
    (style ? `<mstts:express-as style="${style}">${body}</mstts:express-as>` : body) +
    `</voice></speak>`
  );
}

// Pierwszy fragment czytamy od razu po pierwszym pełnym zdaniu, żeby awatar szybko zaczął mówić.
export const MIN_FIRST_SPEECH_CHUNK = 20;
// Kolejne fragmenty są dłuższe: synteza dostaje więcej kontekstu, więc intonacja jest płynniejsza.
// W praktyce, zanim awatar skończy pierwsze zdanie, model zdąży wygenerować resztę odpowiedzi.
export const MIN_SPEECH_CHUNK = 120;

const boundary = /(?<!\d)[.!?…]+["”»)]*(?=\s)|\n{2,}/g;

// Zwraca gotowy do odczytania początek bufora (pełne zdania o łącznej długości co najmniej
// `minLength`) i resztę. Po zakończeniu strumienia (`final`) oddaje cały bufor.
export function takeSpeechChunk(
  buffer: string,
  final: boolean,
  minLength = MIN_SPEECH_CHUNK,
): [chunk: string, rest: string] {
  if (final) return [buffer, ""];
  let end = 0;
  for (const match of buffer.matchAll(boundary)) end = match.index + match[0].length;
  if (end === 0 || end < minLength) return ["", buffer];
  return [buffer.slice(0, end), buffer.slice(end)];
}

// Usuwa formatowanie Markdown, którego synteza nie powinna czytać.
export function toSpeechText(text: string): string {
  const lines = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .split(/\n+/)
    .map((line) =>
      line
        .replace(/^\s*(#{1,6}\s+|>\s*|[-*•]\s+|\d+[.)]\s+)/, "")
        .replace(/\*\*|__|~~|[*`]/g, "")
        .trim(),
    )
    .filter(Boolean);
  // Osobne linie (np. punkty listy) kończymy kropką, żeby synteza zrobiła pauzę.
  return lines
    .map((line, index) =>
      index < lines.length - 1 && !/[.!?…:;,]$/.test(line) ? `${line}.` : line,
    )
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}
