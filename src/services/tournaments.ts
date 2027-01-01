import { and, count, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { entries, entryPlayers, matches, riotAccounts, teamMembers, teams, tournaments, user } from "@/db/schema";
import { parseKick } from "@/domain/kick";
import {
  BRACKET_SIZES, MAX_ROSTER, MIN_PLAYERS, MIN_TEAMS, TEAM_SIZE, bracket, bracketPlacement, nextSlot, validScore,
} from "@/domain/tournament";
import { UserError } from "@/lib/errors";

export type Actor = { id: string; role: string };
type Match = typeof matches.$inferSelect;
type Tournament = typeof tournaments.$inferSelect;

export const tournamentInput = z.object({
  name: z.string().trim().min(4, "Ad en az 4 karakter olmalı.").max(60),
  description: z.string().trim().max(1000),
  bestOf: z.coerce.number().refine((n) => [1, 3, 5].includes(n), "Maçlar 1, 3 veya 5 oyun olabilir."),
  maxTeams: z.coerce.number().refine((n) => BRACKET_SIZES.some((size) => size === n), "Turnuva 4, 8 veya 16 takımlık olabilir."),
  startsAt: z.date("Geçerli bir başlangıç tarihi seç."),
});

function requireAdmin(actor: Actor) {
  if (actor.role !== "admin") throw new UserError("Bu işlem için yönetici olmalısın.");
}
async function lockTournament(tx: Db, id: string, ...statuses: Tournament["status"][]) {
  const [t] = await tx.select().from(tournaments).where(eq(tournaments.id, id)).for("update");
  if (!t) throw new UserError("Turnuva bulunamadı.");
  if (!statuses.includes(t.status)) throw new UserError("Turnuva bu işlem için uygun aşamada değil.");
  return t;
}

export async function createTournament(db: Db, actor: Actor, input: z.infer<typeof tournamentInput>) {
  requireAdmin(actor);
  const [row] = await db.insert(tournaments).values({ ...input, createdBy: actor.id }).onConflictDoNothing().returning();
  if (!row) throw new UserError("Bu adda bir turnuva var.");
  return row.id;
}

export async function registerTeam(db: Db, actor: Actor, tournamentId: string, teamId: string, roster: string[]) {
  const players = [...new Set(roster)];
  if (players.length < TEAM_SIZE || players.length > MAX_ROSTER) throw new UserError(`Kadroda ${TEAM_SIZE} ila ${MAX_ROSTER} oyuncu olmalı.`);
  await db.transaction(async (tx) => {
    const t = await lockTournament(tx, tournamentId, "registration");
    const [team] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.captainId, actor.id), eq(teams.archived, false)));
    if (!team) throw new UserError("Takımı yalnızca kaptanı kaydedebilir.");
    const linked = await tx.select({ id: teamMembers.userId }).from(teamMembers)
      .innerJoin(riotAccounts, eq(riotAccounts.userId, teamMembers.userId))
      .where(and(eq(teamMembers.teamId, teamId), inArray(teamMembers.userId, players)));
    if (linked.length !== players.length) throw new UserError("Kadrodaki herkes takımda olmalı ve Riot hesabını bağlamış olmalı.");
    const [n] = await tx.select({ n: count() }).from(entries).where(eq(entries.tournamentId, tournamentId));
    if (n!.n >= t.maxTeams) throw new UserError("Kontenjan doldu.");
    const [entry] = await tx.insert(entries).values({ tournamentId, teamId }).onConflictDoNothing().returning();
    if (!entry) throw new UserError("Takımın zaten kayıtlı.");
    const added = await tx.insert(entryPlayers).values(players.map((userId) => ({ entryId: entry.id, tournamentId, userId }))).onConflictDoNothing().returning();
    if (added.length !== players.length) throw new UserError("Kadrodan biri bu turnuvada başka bir takımda kayıtlı.");
  });
}

export async function withdrawTeam(db: Db, actor: Actor, entryId: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ tournamentId: entries.tournamentId, captainId: teams.captainId }).from(entries)
      .innerJoin(teams, eq(teams.id, entries.teamId)).where(eq(entries.id, entryId));
    if (!row || (row.captainId !== actor.id && actor.role !== "admin")) throw new UserError("Kaydı yalnızca kaptan veya yönetici silebilir.");
    await lockTournament(tx, row.tournamentId, "registration");
    await tx.delete(entries).where(eq(entries.id, entryId));
  });
}

/** Rastgele kura çeker ve eleme ağacını kurar. */
export async function startTournament(db: Db, actor: Actor, tournamentId: string) {
  requireAdmin(actor);
  await db.transaction(async (tx) => {
    const t = await lockTournament(tx, tournamentId, "registration");
    const rows = await tx.select({ id: entries.id }).from(entries).where(eq(entries.tournamentId, t.id));
    const [players] = await tx.select({ n: count() }).from(entryPlayers).where(eq(entryPlayers.tournamentId, t.id));
    if (rows.length < MIN_TEAMS || players!.n < MIN_PLAYERS) {
      throw new UserError(`Başlamak için en az ${MIN_TEAMS} takım ve ${MIN_PLAYERS} oyuncu gerekli. Riot kuralları 20 kişinin altına izin vermiyor.`);
    }
    const draw = rows.map((r) => r.id);
    for (let i = draw.length - 1; i > 0; i--) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
      [draw[i], draw[j]] = [draw[j]!, draw[i]!];
    }
    for (const [i, id] of draw.entries()) await tx.update(entries).set({ seed: i + 1 }).where(eq(entries.id, id));
    await tx.insert(matches).values(bracket(draw).map((slot) => ({
      tournamentId: t.id, round: slot.round, position: slot.position, bestOf: t.bestOf,
      homeId: slot.home, awayId: slot.away, status: slot.bye ? "bye" as const : slot.home && slot.away ? "ready" as const : "waiting" as const,
    })));
    await tx.update(tournaments).set({ status: "playoff" }).where(eq(tournaments.id, t.id));
  });
}

export async function cancelTournament(db: Db, actor: Actor, tournamentId: string) {
  requireAdmin(actor);
  await db.transaction(async (tx) => {
    await lockTournament(tx, tournamentId, "registration", "playoff");
    await tx.update(tournaments).set({ status: "cancelled" }).where(eq(tournaments.id, tournamentId));
  });
}

/** Final sonuçlanınca turnuvayı kapatır ve dereceleri yazar. Kapanana kadar yönetici sonucu düzeltebilir. */
export async function finishTournament(db: Db, actor: Actor, tournamentId: string) {
  requireAdmin(actor);
  await db.transaction(async (tx) => {
    const t = await lockTournament(tx, tournamentId, "playoff");
    const all = await tx.select().from(matches).where(eq(matches.tournamentId, t.id));
    if (all.some((m) => m.status !== "confirmed" && m.status !== "bye")) throw new UserError("Önce bütün maçlar sonuçlanmalı.");
    const rounds = Math.max(...all.map((m) => m.round));
    for (const m of all.filter((x) => x.status === "confirmed")) {
      const homeWon = m.homeScore! > m.awayScore!, loser = homeWon ? m.awayId! : m.homeId!, winner = homeWon ? m.homeId! : m.awayId!;
      await tx.update(entries).set({ placement: bracketPlacement(rounds, m.round) }).where(eq(entries.id, loser));
      if (m.round === rounds) await tx.update(entries).set({ placement: 1 }).where(eq(entries.id, winner));
    }
    await tx.update(tournaments).set({ status: "finished" }).where(eq(tournaments.id, t.id));
  });
}

/** Maçı ve turnuvayı kilitler; oyuncunun hangi tarafın kaptanı olduğunu bulur. */
async function openMatch(tx: Db, actor: Actor, matchId: string) {
  const [found] = await tx.select().from(matches).where(eq(matches.id, matchId));
  if (!found) throw new UserError("Maç bulunamadı.");
  const t = await lockTournament(tx, found.tournamentId, "playoff");
  const [match] = await tx.select().from(matches).where(eq(matches.id, matchId)).for("update");
  const sides = [match!.homeId, match!.awayId].filter((x): x is string => !!x);
  const [side] = sides.length ? await tx.select({ id: entries.id }).from(entries).innerJoin(teams, eq(teams.id, entries.teamId))
    .where(and(inArray(entries.id, sides), eq(teams.captainId, actor.id))) : [];
  return { t, match: match!, side: side?.id ?? null };
}

async function confirm(tx: Db, match: Match, homeScore: number, awayScore: number) {
  await tx.update(matches).set({ homeScore, awayScore, status: "confirmed", live: false }).where(eq(matches.id, match.id));
  const next = nextSlot(match.round, match.position);
  const [target] = await tx.select().from(matches).where(and(
    eq(matches.tournamentId, match.tournamentId), eq(matches.round, next.round), eq(matches.position, next.position)));
  if (!target) return;
  if (!["waiting", "ready"].includes(target.status)) throw new UserError("Sonraki maçın sonucu girilmiş. Bu sonuç artık değiştirilemez.");
  const winner = homeScore > awayScore ? match.homeId : match.awayId;
  const other = next.side === "home" ? target.awayId : target.homeId;
  await tx.update(matches).set({ [next.side === "home" ? "homeId" : "awayId"]: winner, status: other ? "ready" : "waiting" }).where(eq(matches.id, target.id));
}

export async function reportMatch(db: Db, actor: Actor, matchId: string, homeScore: number, awayScore: number) {
  await db.transaction(async (tx) => {
    const { match, side } = await openMatch(tx, actor, matchId);
    if (!side) throw new UserError("Sonucu yalnızca iki takımın kaptanları girebilir.");
    if (match.status !== "ready" && !(match.status === "reported" && match.reportedBy === side)) throw new UserError("Bu maça şu an sonuç girilemez.");
    if (!validScore(match.bestOf, homeScore, awayScore)) throw new UserError(`Skor geçersiz. ${Math.ceil(match.bestOf / 2)} oyun alan kazanır.`);
    await tx.update(matches).set({ homeScore, awayScore, status: "reported", reportedBy: side }).where(eq(matches.id, matchId));
  });
}

export async function answerReport(db: Db, actor: Actor, matchId: string, agree: boolean) {
  await db.transaction(async (tx) => {
    const { match, side } = await openMatch(tx, actor, matchId);
    if (match.status !== "reported") throw new UserError("Onay bekleyen bir sonuç yok.");
    if (!side || side === match.reportedBy) throw new UserError("Sonucu rakip takımın kaptanı onaylar.");
    if (agree) await confirm(tx, match, match.homeScore!, match.awayScore!);
    else await tx.update(matches).set({ status: "disputed" }).where(eq(matches.id, matchId));
  });
}

/** Yönetici kararı: itiraz, hükmen sonuç veya düzeltme. */
export async function resolveMatch(db: Db, actor: Actor, matchId: string, homeScore: number, awayScore: number) {
  requireAdmin(actor);
  await db.transaction(async (tx) => {
    const { match } = await openMatch(tx, actor, matchId);
    if (!match.homeId || !match.awayId) throw new UserError("Bu maçın takımları henüz belli değil.");
    if (!validScore(match.bestOf, homeScore, awayScore)) throw new UserError(`Skor geçersiz. ${Math.ceil(match.bestOf / 2)} oyun alan kazanır.`);
    await confirm(tx, match, homeScore, awayScore);
  });
}

/** Kanal boş bırakılırsa yayın bölümü kapanır. */
export async function setBroadcast(db: Db, actor: Actor, tournamentId: string, channelInput: string, casterId: string | null) {
  requireAdmin(actor);
  const kickChannel = channelInput.trim() ? parseKick(channelInput) : "";
  if (kickChannel === null) throw new UserError("Kick adresini kick.com/kanal biçiminde yaz.");
  if (casterId && !(await db.select({ id: user.id }).from(user).where(eq(user.id, casterId))).length) throw new UserError("Yorumcu bulunamadı.");
  await db.transaction(async (tx) => {
    await lockTournament(tx, tournamentId, "registration", "playoff");
    await tx.update(tournaments).set({ kickChannel, casterId }).where(eq(tournaments.id, tournamentId));
    if (!kickChannel) await tx.update(matches).set({ live: false }).where(eq(matches.tournamentId, tournamentId));
  });
}

/** Yayını yönetici veya yorumcu açar. Tek kanal olduğu için aynı anda tek maç canlıdır. */
export async function setLive(db: Db, actor: Actor, matchId: string, live: boolean) {
  await db.transaction(async (tx) => {
    const { t, match } = await openMatch(tx, actor, matchId);
    if (actor.role !== "admin" && t.casterId !== actor.id) throw new UserError("Yayını yalnızca yönetici veya yorumcu açabilir.");
    if (live && !t.kickChannel) throw new UserError("Önce turnuvanın Kick kanalını yaz.");
    if (live && (!match.homeId || !match.awayId || match.status === "confirmed")) throw new UserError("Bu maç yayına alınamaz.");
    if (live) await tx.update(matches).set({ live: false }).where(eq(matches.tournamentId, t.id));
    await tx.update(matches).set({ live }).where(eq(matches.id, matchId));
  });
}

export async function scheduleMatch(db: Db, actor: Actor, matchId: string, scheduledAt: Date | null, lobbyCode: string) {
  requireAdmin(actor);
  await db.update(matches).set({ scheduledAt, lobbyCode: lobbyCode.trim().slice(0, 120) }).where(eq(matches.id, matchId));
}
