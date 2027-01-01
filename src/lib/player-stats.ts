import "server-only";
import { after } from "next/server";
import type { Db } from "@/db";
import { playerStats } from "@/db/queries";
import type { riotAccounts } from "@/db/schema";
import { getRiotClient } from "@/riot/client";
import { STATS_TTL, syncStats } from "@/services/stats";

/** Saklanan istatistikleri verir; eskimişse yanıt gittikten sonra Riot'tan yeniler. */
export async function loadStats(db: Db, userId: string, riot: typeof riotAccounts.$inferSelect | null) {
  const stats = await playerStats(db, userId), client = getRiotClient(), at = riot?.statsAt?.getTime();
  const stale = !!riot && !!client && (!at || Date.now() - at > STATS_TTL);
  if (stale) after(() => syncStats(db, client, userId));
  return { ...stats, fetching: stale || (!stats.matches.length && !!at && Date.now() - at < 30_000) };
}
