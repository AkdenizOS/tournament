import type { Mastery, Rank } from "@/db/schema";
import type { RiotClient, RiotId } from "@/riot/client";

/** Testler için Riot taklidi: aynı ad hep aynı uydurma veriyi verir. Siteye bağlanmaz. */
export function fakeClient(): RiotClient {
  const hash = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const TIERS = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND"];
  const rank = (h: number): Rank => ({ tier: TIERS[h % 7]!, division: ["IV", "III", "II", "I"][(h >>> 3) % 4]!, lp: (h >>> 5) % 100, wins: 20 + ((h >>> 7) % 90), losses: 20 + ((h >>> 9) % 85) });
  const champions = [103, 22, 64, 412, 157, 99, 86, 222, 254, 81, 61, 25, 33, 1, 11, 54, 89, 122, 51, 67, 134, 16, 12, 24];
  const pool = (puuid: string): Mastery[] => {
    const h = hash(puuid), base = 60_000 + (h % 260_000);
    return champions.map((_, i) => {
      const points = Math.round(base / (1 + i * 0.55));
      return { championId: champions[(h + i * 5) % champions.length]!, points, level: 1 + Math.floor(points / 11_000), playedAt: Date.now() - ((h >>> (i % 9)) % 60) * 86_400_000 };
    });
  };
  const byPuuid = (puuid: string): RiotId => {
    const [, gameName = "", tagLine = ""] = puuid.split("|");
    return { puuid, gameName, tagLine };
  };
  return {
    findByRiotId: async (gameName, tagLine) => ({ puuid: `test|${gameName.toLocaleLowerCase("tr")}|${tagLine.toUpperCase()}`, gameName, tagLine }),
    findByPuuid: async (puuid) => byPuuid(puuid),
    iconId: async (puuid) => hash(puuid) % 29,
    snapshot: async (puuid) => {
      const h = hash(puuid);
      return {
        iconId: h % 29, level: 30 + (h % 400), solo: rank(h), flex: h % 3 ? rank(h >>> 4) : null,
        masteries: pool(puuid).slice(0, 3),
      };
    },
    masteries: async (puuid) => pool(puuid),
    matchIds: async (puuid, count) => Array.from({ length: count }, (_, i) => `TEST_${hash(puuid)}_${i}`),
    match: async (matchId, puuid) => {
      const i = Number(matchId.split("_")[2]), h = hash(matchId), owned = pool(puuid);
      return {
        matchId, championId: owned[h % 4 === 0 ? 3 : h % 3]!.championId, queue: [420, 420, 440, 450][h % 4]!, win: (h >>> 4) % 20 < 11, kills: (h >>> 6) % 13, deaths: (h >>> 9) % 10, assists: (h >>> 12) % 18,
        cs: 90 + ((h >>> 5) % 160), role: ["top", "jungle", "mid", "adc", "support"][(hash(puuid) + (h % 5 === 0 ? 1 : 0)) % 5]!, seconds: 1100 + (h % 1300), playedAt: new Date(Date.now() - (i + 1) * 31_000_000),
      };
    },
  };
}
