import type { Mastery, Rank, playedMatches } from "@/db/schema";
import { UserError } from "@/lib/errors";

export type RiotId = { puuid: string; gameName: string; tagLine: string };
export type RiotSnapshot = { iconId: number; level: number; solo: Rank | null; flex: Rank | null; masteries: Mastery[] };
export type PlayedMatch = Omit<typeof playedMatches.$inferSelect, "userId">;
export interface RiotClient {
  findByRiotId(gameName: string, tagLine: string): Promise<RiotId>;
  findByPuuid(puuid: string): Promise<RiotId>;
  iconId(puuid: string): Promise<number>;
  snapshot(puuid: string): Promise<RiotSnapshot>;
  /** Oynanmış bütün şampiyonlar, puana göre. */
  masteries(puuid: string): Promise<Mastery[]>;
  matchIds(puuid: string, count: number): Promise<string[]>;
  /** Özel oyun, Arena ve baştan alınan maçlarda null. */
  match(matchId: string, puuid: string): Promise<PlayedMatch | null>;
}
const ROLE: Record<string, string> = { TOP: "top", JUNGLE: "jungle", MIDDLE: "mid", BOTTOM: "adc", UTILITY: "support" };

// Hesap verisi bölgesel sunucuda, oyun verisi Türkiye sunucusunda.
const REGIONAL = "https://europe.api.riotgames.com";
const PLATFORM = "https://tr1.api.riotgames.com";

export function liveClient(apiKey: string, fetcher: typeof fetch = fetch): RiotClient {
  async function get<T>(url: string): Promise<T> {
    let res: Response;
    try {
      res = await fetcher(url, { headers: { "X-Riot-Token": apiKey }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    } catch {
      throw new UserError("Riot sunucusuna ulaşılamadı. Biraz sonra tekrar dene.");
    }
    if (res.ok) return res.json() as Promise<T>;
    if (res.status === 404) throw new UserError("Bu Riot hesabı bulunamadı. Adı ve # sonrasını kontrol et.");
    if (res.status === 429) throw new UserError("Riot şu an çok istek aldı. Bir iki dakika sonra tekrar dene.");
    if (res.status === 401 || res.status === 403) {
      console.error(`Riot API anahtarı reddedildi (${res.status}). Geliştirme anahtarları 24 saatte bir yenilenir.`);
      throw new UserError("Riot bağlantısı şu an kapalı. Yöneticilere haber ver.");
    }
    throw new UserError("Riot sunucusu hata verdi. Biraz sonra tekrar dene.");
  }
  const e = encodeURIComponent;
  const summoner = (puuid: string) =>
    get<{ profileIconId: number; summonerLevel: number }>(`${PLATFORM}/lol/summoner/v4/summoners/by-puuid/${e(puuid)}`);
  const masteries = async (puuid: string, top = "") => (await get<{ championId: number; championPoints: number; championLevel: number; lastPlayTime: number }[]>(
    `${PLATFORM}/lol/champion-mastery/v4/champion-masteries/by-puuid/${e(puuid)}${top}`,
  )).map((m) => ({ championId: m.championId, points: m.championPoints, level: m.championLevel, playedAt: m.lastPlayTime }));
  return {
    masteries: (puuid) => masteries(puuid),
    matchIds: (puuid, count) => get(`${REGIONAL}/lol/match/v5/matches/by-puuid/${e(puuid)}/ids?start=0&count=${count}`),
    async match(matchId, puuid) {
      type Player = { puuid: string; championId: number; win: boolean; kills: number; deaths: number; assists: number; totalMinionsKilled: number; neutralMinionsKilled: number; teamPosition: string; gameEndedInEarlySurrender: boolean };
      const { info } = await get<{ info: { queueId: number; gameMode: string; gameDuration: number; gameStartTimestamp: number; participants: Player[] } }>(`${REGIONAL}/lol/match/v5/matches/${e(matchId)}`);
      const p = info.participants.find((x) => x.puuid === puuid);
      // Özel oyunlar herkese açık değildir; Arena'da galibiyet sıralamaya göredir.
      if (!p || info.queueId === 0 || info.gameMode === "CHERRY" || p.gameEndedInEarlySurrender) return null;
      return { matchId, championId: p.championId, queue: info.queueId, win: p.win, kills: p.kills, deaths: p.deaths, assists: p.assists, cs: p.totalMinionsKilled + p.neutralMinionsKilled, role: ROLE[p.teamPosition] ?? "", seconds: info.gameDuration, playedAt: new Date(info.gameStartTimestamp) };
    },
    findByRiotId: (name, tag) => get(`${REGIONAL}/riot/account/v1/accounts/by-riot-id/${e(name)}/${e(tag)}`),
    findByPuuid: (puuid) => get(`${REGIONAL}/riot/account/v1/accounts/by-puuid/${e(puuid)}`),
    iconId: async (puuid) => (await summoner(puuid)).profileIconId,
    async snapshot(puuid) {
      type League = { queueType: string; tier: string; rank: string; leaguePoints: number; wins: number; losses: number };
      const [s, leagues, top] = await Promise.all([
        summoner(puuid),
        get<League[]>(`${PLATFORM}/lol/league/v4/entries/by-puuid/${e(puuid)}`),
        masteries(puuid, "/top?count=3"),
      ]);
      const rank = (queue: string): Rank | null => {
        const l = leagues.find((x) => x.queueType === queue);
        return l ? { tier: l.tier, division: l.rank, lp: l.leaguePoints, wins: l.wins, losses: l.losses } : null;
      };
      return {
        iconId: s.profileIconId, level: s.summonerLevel, solo: rank("RANKED_SOLO_5x5"), flex: rank("RANKED_FLEX_SR"),
        masteries: top,
      };
    },
  };
}

/** Anahtar yoksa null: LoL bağlama kapanır, uydurma veri gösterilmez. */
export function getRiotClient(): RiotClient | null {
  const key = process.env.RIOT_API_KEY;
  return key ? liveClient(key) : null;
}
