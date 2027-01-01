/** Topluluğun Kick kanalı. Turnuva kendi kanalını seçebilir. */
export const KICK_CHANNEL = "keremduz";
export const kickUrl = (channel: string) => `https://kick.com/${channel}`;
/** "https://kick.com/ad" veya "ad" kabul eder; tanınmayan girişte null. */
export function parseKick(input: string): string | null {
  return /^(?:(?:https?:\/\/)?(?:www\.)?kick\.com\/)?([a-z0-9_-]{3,30})\/?$/i.exec(input.trim())?.[1]?.toLowerCase() ?? null;
}
