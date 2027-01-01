import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import type { Db } from "@/db";
import { championMasteries, entryPlayers, playedMatches, riotAccounts, riotChallenges, tournaments } from "@/db/schema";
import { UserError } from "@/lib/errors";
import type { RiotClient, RiotId } from "@/riot/client";

/** Hesap doğru, simge henüz değişmemiş. */
export class IconPending extends UserError {}

const STARTER_ICONS = 29; // 0-28 her hesapta açık
const CHALLENGE_MS = 15 * 60_000;
export const REFRESH_MS = 10 * 60_000;

const pick = (a: RiotId) => ({ puuid: a.puuid, gameName: a.gameName, tagLine: a.tagLine });

async function otherOwner(db: Db, puuid: string, userId: string) {
  const [owner] = await db.select().from(riotAccounts).where(and(eq(riotAccounts.puuid, puuid), ne(riotAccounts.userId, userId)));
  if (owner?.verifiedAt) throw new UserError("Bu Riot hesabının sahibi başka bir üye olarak doğrulanmış. Hesap seninse yöneticilere yaz.");
  return owner;
}

/**
 * Riot ID'yi beyanla hemen bağlar. Hesabı başka bir üye kanıtsız bağlamışsa anlaşmazlık açılır:
 * hesabın gerçek sahibi, istenen başlangıç simgesini takarak onu geri alır.
 */
export async function connect(db: Db, client: RiotClient, userId: string, riotId: string): Promise<"linked" | "disputed"> {
  const match = /^\s*([^#]{3,16})#([\p{L}\p{N}]{2,5})\s*$/u.exec(riotId);
  if (!match) throw new UserError("Riot ID'ni Ad#TR1 biçiminde yaz.");
  const found = await client.findByRiotId(match[1]!.trim(), match[2]!);
  if (!(await otherOwner(db, found.puuid, userId))) {
    await save(db, client, userId, found, false);
    return "linked";
  }
  const current = await client.iconId(found.puuid);
  let iconId = crypto.getRandomValues(new Uint32Array(1))[0]! % (STARTER_ICONS - 1);
  if (iconId >= current) iconId++;
  const row = { ...pick(found), currentIconId: current, iconId, expiresAt: new Date(Date.now() + CHALLENGE_MS) };
  await db.insert(riotChallenges).values({ userId, ...row }).onConflictDoUpdate({ target: riotChallenges.userId, set: row });
  return "disputed";
}

export async function verifyLink(db: Db, client: RiotClient, userId: string) {
  const [challenge] = await db.select().from(riotChallenges).where(eq(riotChallenges.userId, userId));
  if (!challenge || challenge.expiresAt < new Date()) throw new UserError("Süre doldu. Riot ID'ni yeniden gir.");
  if (await client.iconId(challenge.puuid) !== challenge.iconId) throw new IconPending("Simge henüz değişmedi.");
  await linkVerified(db, client, userId, challenge);
}

/** Sahipliği kanıtlanmış hesabı üyeye yazar; kanıtsız bağlayan üyeden alır. */
export async function linkVerified(db: Db, client: RiotClient, userId: string, verified: RiotId) {
  await otherOwner(db, verified.puuid, userId);
  await save(db, client, userId, verified, true);
}

async function save(db: Db, client: RiotClient, userId: string, account: RiotId, proven: boolean) {
  const [mine] = await db.select().from(riotAccounts).where(eq(riotAccounts.userId, userId));
  const same = mine?.puuid === account.puuid;
  if (mine && !same) await assertNotPlaying(db, userId);
  const now = new Date();
  const row = { ...pick(account), ...(await client.snapshot(account.puuid)), verifiedAt: proven ? now : same ? mine.verifiedAt : null, refreshedAt: now, ...(same ? {} : { statsAt: null }) };
  try {
    await db.transaction(async (tx) => {
      if (proven) await tx.delete(riotAccounts).where(and(eq(riotAccounts.puuid, account.puuid), ne(riotAccounts.userId, userId), isNull(riotAccounts.verifiedAt)));
      if (!same) {
        await tx.delete(championMasteries).where(eq(championMasteries.userId, userId));
        await tx.delete(playedMatches).where(eq(playedMatches.userId, userId));
      }
      await tx.insert(riotAccounts).values({ userId, ...row }).onConflictDoUpdate({ target: riotAccounts.userId, set: row });
      await tx.delete(riotChallenges).where(eq(riotChallenges.userId, userId));
    });
  } catch (error) {
    // İki üye aynı anda aynı hesabı bağladı.
    const code = (error as { cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code;
    if (code === "23505") throw new UserError("Bu hesap az önce başka bir üyeye bağlandı. Tekrar dene.");
    throw error;
  }
}

export async function refreshLink(db: Db, client: RiotClient, userId: string) {
  const [mine] = await db.select().from(riotAccounts).where(eq(riotAccounts.userId, userId));
  if (!mine) throw new UserError("Önce Riot hesabını bağla.");
  if (Date.now() - mine.refreshedAt.getTime() < REFRESH_MS) throw new UserError("Bilgilerin az önce yenilendi. 10 dakika sonra tekrar deneyebilirsin.");
  const [identity, snapshot] = await Promise.all([client.findByPuuid(mine.puuid), client.snapshot(mine.puuid)]);
  await db.update(riotAccounts).set({ ...pick(identity), ...snapshot, refreshedAt: new Date() }).where(eq(riotAccounts.userId, userId));
}

export async function unlink(db: Db, userId: string) {
  await assertNotPlaying(db, userId);
  await db.delete(riotAccounts).where(eq(riotAccounts.userId, userId));
}

export async function assertNotPlaying(db: Db, userId: string) {
  const [active] = await db.select({ name: tournaments.name }).from(entryPlayers)
    .innerJoin(tournaments, eq(tournaments.id, entryPlayers.tournamentId))
    .where(and(eq(entryPlayers.userId, userId), inArray(tournaments.status, ["registration", "league", "playoff"])));
  if (active) throw new UserError(`${active.name} kadrosundasın. Bu işlem turnuva bitince yapılabilir.`);
}
