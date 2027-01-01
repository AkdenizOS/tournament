import { and, eq, inArray, isNull, lt, or } from "drizzle-orm";
import type { Db } from "@/db";
import { championMasteries, playedMatches, riotAccounts } from "@/db/schema";
import { UserError } from "@/lib/errors";
import type { RiotClient } from "@/riot/client";

const MATCHES = 20;
/** Geliştirme anahtarı saniyede 20, iki dakikada 100 istek verir. */
const AT_ONCE = 5;
export const STATS_TTL = 30 * 60_000;
const RETRY = 2 * 60_000;

/**
 * Ustalıkları ve yeni maçları çeker. Aynı üye için yarım saatte bir çalışır; aynı anda açılan
 * sayfalardan yalnızca biri çeker. Riot sınırına takılırsa aldığı kadarını saklar, iki dakika sonra sürer.
 */
export async function syncStats(db: Db, client: RiotClient, userId: string): Promise<boolean> {
  const stale = new Date(Date.now() - STATS_TTL);
  const [account] = await db.update(riotAccounts).set({ statsAt: new Date() })
    .where(and(eq(riotAccounts.userId, userId), or(isNull(riotAccounts.statsAt), lt(riotAccounts.statsAt, stale)))).returning();
  if (!account) return false;
  try {
    const masteries = await client.masteries(account.puuid);
    await db.transaction(async (tx) => {
      await tx.delete(championMasteries).where(eq(championMasteries.userId, userId));
      if (masteries.length) await tx.insert(championMasteries).values(masteries.map((m) => ({ userId, championId: m.championId, level: m.level, points: m.points, playedAt: new Date(m.playedAt) })));
    });
    const ids = await client.matchIds(account.puuid, MATCHES);
    const known = ids.length ? await db.select({ id: playedMatches.matchId }).from(playedMatches).where(and(eq(playedMatches.userId, userId), inArray(playedMatches.matchId, ids))) : [];
    const missing = ids.filter((id) => !known.some((k) => k.id === id));
    for (let i = 0; i < missing.length; i += AT_ONCE) {
      const rows = (await Promise.all(missing.slice(i, i + AT_ONCE).map((id) => client.match(id, account.puuid)))).filter((m) => m !== null);
      if (rows.length) await db.insert(playedMatches).values(rows.map((m) => ({ userId, ...m }))).onConflictDoNothing();
    }
    return true;
  } catch (error) {
    await db.update(riotAccounts).set({ statsAt: new Date(Date.now() - STATS_TTL + RETRY) }).where(eq(riotAccounts.userId, userId));
    if (error instanceof UserError) return false;
    throw error;
  }
}
