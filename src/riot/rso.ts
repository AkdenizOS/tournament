import { UserError } from "@/lib/errors";
import type { RiotId } from "./client";

/**
 * Riot ile giriş (RSO). İstemci bilgisi yalnızca onaylı production uygulamasına verilir.
 * Uçlar: https://auth.riotgames.com/.well-known/openid-configuration
 */
export type Rso = { clientId: string; clientSecret: string; redirectUri: string };

export function getRso(): Rso | null {
  const { RIOT_RSO_CLIENT_ID: clientId, RIOT_RSO_CLIENT_SECRET: clientSecret, BETTER_AUTH_URL: base, RIOT_API_KEY } = process.env;
  return clientId && clientSecret && base && RIOT_API_KEY ? { clientId, clientSecret, redirectUri: new URL("/riot/donus", base).href } : null;
}

export function authorizeUrl(rso: Rso, state: string) {
  const url = new URL("https://auth.riotgames.com/authorize");
  url.search = new URLSearchParams({ client_id: rso.clientId, redirect_uri: rso.redirectUri, response_type: "code", scope: "openid", state, ui_locales: "tr" }).toString();
  return url.href;
}

/** Kodu jetona, jetonu hesaba çevirir. Jeton saklanmaz. */
export async function identify(rso: Rso, code: string, fetcher: typeof fetch = fetch): Promise<RiotId> {
  const call = async <T,>(url: string, init: RequestInit) => {
    const res = await fetcher(url, { ...init, signal: AbortSignal.timeout(8000), cache: "no-store" }).catch(() => null);
    if (!res?.ok) {
      console.error(`Riot girişi başarısız: ${new URL(url).pathname} ${res?.status ?? "bağlantı yok"}`);
      throw new UserError("Riot girişi tamamlanamadı. Tekrar dene.");
    }
    return res.json() as Promise<T>;
  };
  const token = await call<{ access_token: string }>("https://auth.riotgames.com/token", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${rso.clientId}:${rso.clientSecret}`).toString("base64")}` },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: rso.redirectUri }),
  });
  return call<RiotId>("https://europe.api.riotgames.com/riot/account/v1/accounts/me", { headers: { Authorization: `Bearer ${token.access_token}` } });
}
