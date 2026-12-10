/** Język rozpoznawania mowy i syntezy. */
export const SPEECH_LANGUAGE = "pl-PL";

/** Postać awatara Azure (bez stylu). */
export const AVATAR_CHARACTER = "celine";
export const AVATAR_STYLE = "";

// Polski głos MAI (Preview) ze stylem „educational”. Dostępne głosy i ich style dla regionu
// zwraca endpoint https://<region>.tts.speech.microsoft.com/cognitiveservices/voices/list
export const AVATAR_VOICE = "pl-PL-Harper:MAI-Voice-2.1-Flash";
export const AVATAR_VOICE_STYLE = "educational";

/** Token Azure Speech wygasa po 10 minutach, więc odnawiamy go z zapasem. */
export const SPEECH_TOKEN_RENEWAL_MS = 8 * 60 * 1000;
