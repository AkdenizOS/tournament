import { and, asc, count, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { entries, posts, profiles, riotAccounts, teamInvites, teamMembers, teamRequests, teams, tournaments, user } from "@/db/schema";
import { LANES, type Lane, lineup } from "@/domain/lineup";
import { UserError } from "@/lib/errors";

export const MAX_MEMBERS = 10;
export const teamInput = z.object({
  name: z.string().trim().min(3, "Takım adı en az 3 karakter olmalı.").max(28, "Takım adı en fazla 28 karakter olabilir."),
  tag: z.string().trim().transform((s) => s.toLocaleUpperCase("tr")).pipe(z.string().regex(/^[\p{Lu}\p{N}]{2,5}$/u, "Kısaltma 2-5 harf veya rakam olmalı.")),
});

export async function ownTeam(db: Db, captainId: string, teamId: string) {
  const [team] = await db.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.captainId, captainId), eq(teams.archived, false)));
  if (!team) throw new UserError("Bu işlemi yalnızca takım kaptanı yapabilir.");
  return team;
}

export async function createTeam(db: Db, userId: string, input: z.infer<typeof teamInput>) {
  const [led] = await db.select({ n: count() }).from(teams).where(and(eq(teams.captainId, userId), eq(teams.archived, false)));
  if (led!.n >= 2) throw new UserError("En fazla 2 takımın kaptanı olabilirsin.");
  return db.transaction(async (tx) => {
    const [team] = await tx.insert(teams).values({ ...input, captainId: userId }).onConflictDoNothing().returning();
    if (!team) throw new UserError("Bu ad veya kısaltma kullanılıyor.");
    await tx.insert(teamMembers).values({ teamId: team.id, userId });
    return team.id;
  });
}

/** Reddedilen üye bu süre dolunca yeniden isteyebilir. */
export const RETRY_MS = 24 * 3_600_000;
const MAX_PENDING = 5;

export async function requestTeam(db: Db, userId: string, teamId: string) {
  const [riot] = await db.select({ id: riotAccounts.userId }).from(riotAccounts).where(eq(riotAccounts.userId, userId));
  if (!riot) throw new UserError("Önce profilinden LoL hesabını bağla.");
  await db.transaction(async (tx) => {
    const [team] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.archived, false)));
    if (!team) throw new UserError("Takım bulunamadı.");
    const members = await tx.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, teamId));
    if (members.some((m) => m.id === userId)) throw new UserError("Zaten bu takımdasın.");
    if (members.length >= MAX_MEMBERS) throw new UserError("Takım dolu.");
    const [invited] = await tx.select({ id: teamInvites.id }).from(teamInvites).where(and(eq(teamInvites.teamId, teamId), eq(teamInvites.userId, userId), eq(teamInvites.status, "pending")));
    if (invited) throw new UserError("Kaptan seni zaten davet etti. Daveti kabul et.");
    const mine = await tx.select().from(teamRequests).where(eq(teamRequests.userId, userId));
    const earlier = mine.find((r) => r.teamId === teamId);
    if (earlier?.status === "pending") throw new UserError("Bu takıma zaten istek gönderdin.");
    if (earlier && Date.now() - earlier.changedAt.getTime() < RETRY_MS) throw new UserError("Kaptan isteğini kabul etmedi. Bir gün sonra yeniden gönderebilirsin.");
    if (mine.filter((r) => r.status === "pending").length >= MAX_PENDING) throw new UserError(`Aynı anda en fazla ${MAX_PENDING} takıma istek gönderebilirsin.`);
    const row = { status: "pending" as const, changedAt: new Date() };
    await tx.insert(teamRequests).values({ teamId, userId, ...row }).onConflictDoUpdate({ target: [teamRequests.teamId, teamRequests.userId], set: row });
  });
}

export async function cancelRequest(db: Db, userId: string, teamId: string) {
  await db.delete(teamRequests).where(and(eq(teamRequests.teamId, teamId), eq(teamRequests.userId, userId), eq(teamRequests.status, "pending")));
}

/** Takıma yalnızca kaptanın onayıyla girilir. */
export async function answerTeamRequest(db: Db, captainId: string, requestId: string, accept: boolean) {
  await db.transaction(async (tx) => {
    const [found] = await tx.select().from(teamRequests).where(eq(teamRequests.id, requestId));
    const [team] = found ? await tx.select().from(teams).where(and(eq(teams.id, found.teamId), eq(teams.archived, false))).for("update") : [];
    if (!found || !team) throw new UserError("Bu istek artık yok.");
    if (team.captainId !== captainId) throw new UserError("İstekleri yalnızca takım kaptanı yanıtlar.");
    const pending = and(eq(teamRequests.id, requestId), eq(teamRequests.status, "pending"));
    if (!accept) {
      await tx.update(teamRequests).set({ status: "declined", changedAt: new Date() }).where(pending);
      return;
    }
    const [n] = await tx.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, team.id));
    if (n!.n >= MAX_MEMBERS) throw new UserError("Takım dolu.");
    const removed = await tx.delete(teamRequests).where(pending).returning();
    if (!removed.length) throw new UserError("Bu istek artık yok.");
    await tx.insert(teamMembers).values({ teamId: team.id, userId: found.userId }).onConflictDoNothing();
    await tx.delete(teamInvites).where(and(eq(teamInvites.teamId, team.id), eq(teamInvites.userId, found.userId)));
  });
}

const MAX_INVITES = 10;
/** Kaptan, oyuncular listesinde görünen bir üyeyi çağırır. Üye kabul etmeden kadroya girmez. */
export async function inviteMember(db: Db, captainId: string, teamId: string, memberId: string) {
  await db.transaction(async (tx) => {
    const [team] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.archived, false))).for("update");
    if (!team || team.captainId !== captainId) throw new UserError("Oyuncuyu yalnızca takım kaptanı davet eder.");
    const [member] = await tx.select({ id: user.id }).from(user).innerJoin(riotAccounts, eq(riotAccounts.userId, user.id)).innerJoin(profiles, eq(profiles.userId, user.id))
      .where(and(eq(user.id, memberId), eq(user.approved, true), eq(profiles.visible, true)));
    if (!member) throw new UserError("Bu oyuncu listede görünmüyor. Ona davet bağlantısını gönder.");
    const members = await tx.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, teamId));
    if (members.some((m) => m.id === memberId)) throw new UserError("Bu oyuncu zaten takımda.");
    if (members.length >= MAX_MEMBERS) throw new UserError("Takım dolu.");
    const [asked] = await tx.select({ id: teamRequests.id }).from(teamRequests).where(and(eq(teamRequests.teamId, teamId), eq(teamRequests.userId, memberId), eq(teamRequests.status, "pending")));
    if (asked) throw new UserError("Bu oyuncu zaten istek gönderdi. İsteğini onayla.");
    const invites = await tx.select().from(teamInvites).where(eq(teamInvites.teamId, teamId)), earlier = invites.find((i) => i.userId === memberId);
    if (earlier?.status === "pending") throw new UserError("Bu oyuncuyu zaten davet ettin.");
    if (earlier && Date.now() - earlier.changedAt.getTime() < RETRY_MS) throw new UserError("Oyuncu daveti kabul etmedi. Bir gün sonra yeniden davet edebilirsin.");
    if (invites.filter((i) => i.status === "pending").length >= MAX_INVITES) throw new UserError(`Aynı anda en fazla ${MAX_INVITES} davet bekleyebilir.`);
    const row = { status: "pending" as const, changedAt: new Date() };
    await tx.insert(teamInvites).values({ teamId, userId: memberId, ...row }).onConflictDoUpdate({ target: [teamInvites.teamId, teamInvites.userId], set: row });
  });
}

export async function cancelInvite(db: Db, captainId: string, teamId: string, memberId: string) {
  await ownTeam(db, captainId, teamId);
  await db.delete(teamInvites).where(and(eq(teamInvites.teamId, teamId), eq(teamInvites.userId, memberId), eq(teamInvites.status, "pending")));
}

/** Daveti yalnızca çağrılan üye yanıtlar. */
export async function answerInvite(db: Db, userId: string, teamId: string, accept: boolean) {
  await db.transaction(async (tx) => {
    const [team] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.archived, false))).for("update");
    const pending = and(eq(teamInvites.teamId, teamId), eq(teamInvites.userId, userId), eq(teamInvites.status, "pending"));
    const [found] = team ? await tx.select({ id: teamInvites.id }).from(teamInvites).where(pending) : [];
    if (!found) throw new UserError("Bu davet artık yok.");
    if (!accept) {
      await tx.update(teamInvites).set({ status: "declined", changedAt: new Date() }).where(pending);
      return;
    }
    const [riot] = await tx.select({ id: riotAccounts.userId }).from(riotAccounts).where(eq(riotAccounts.userId, userId));
    if (!riot) throw new UserError("Önce profilinden LoL hesabını bağla.");
    const [n] = await tx.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, teamId));
    if (n!.n >= MAX_MEMBERS) throw new UserError("Takım dolu.");
    await tx.delete(teamInvites).where(pending);
    await tx.delete(teamRequests).where(and(eq(teamRequests.teamId, teamId), eq(teamRequests.userId, userId)));
    await tx.insert(teamMembers).values({ teamId, userId }).onConflictDoNothing();
  });
}

/** Turnuva kadrosu kayıt anında donar; takımdan ayrılmak o kadroyu değiştirmez. */
export async function removeMember(db: Db, actorId: string, teamId: string, memberId: string) {
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
  if (!team) throw new UserError("Takım bulunamadı.");
  if (memberId === team.captainId) throw new UserError("Kaptan ayrılamaz. Önce kaptanlığı devret.");
  if (actorId !== memberId && actorId !== team.captainId) throw new UserError("Bu işlemi yalnızca takım kaptanı yapabilir.");
  await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, memberId)));
}

/** Tam kadroda herkesin tek rolü olur. Dolu bir rol seçilirse iki oyuncu yer değiştirir. */
export async function setTeamRole(db: Db, actorId: string, teamId: string, memberId: string, role: string) {
  if (!LANES.includes(role as Lane)) throw new UserError("Bir rol seç.");
  await db.transaction(async (tx) => {
    const [team] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.archived, false))).for("update");
    if (!team) throw new UserError("Takım bulunamadı.");
    const rows = await tx.select({ id: teamMembers.userId, fixed: teamMembers.role, primary: profiles.primaryRole, secondary: profiles.secondaryRole }).from(teamMembers)
      .leftJoin(profiles, eq(profiles.userId, teamMembers.userId)).where(eq(teamMembers.teamId, teamId)).orderBy(asc(teamMembers.joinedAt), asc(teamMembers.userId));
    if (!rows.some((m) => m.id === memberId)) throw new UserError("Bu oyuncu takımda değil.");
    if (actorId !== memberId && actorId !== team.captainId) throw new UserError("Başkasının rolünü yalnızca takım kaptanı değiştirir.");
    if (rows.length < LANES.length) throw new UserError("Takım rolleri kadro beş kişi olunca belli olur.");
    const people = rows.map((m) => ({ ...m, primary: m.primary ?? "fill", secondary: m.secondary ?? "fill" })), slots = lineup(people);
    const mine = LANES.find((l) => slots[l]?.id === memberId), holder = slots[role as Lane];
    if (mine) slots[mine] = holder;
    slots[role as Lane] = people.find((m) => m.id === memberId)!;
    for (const m of rows) await tx.update(teamMembers).set({ role: LANES.find((l) => slots[l]?.id === m.id) ?? null }).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, m.id)));
  });
}

export async function transferCaptain(db: Db, actorId: string, teamId: string, memberId: string) {
  await ownTeam(db, actorId, teamId);
  const [member] = await db.select().from(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, memberId)));
  if (!member) throw new UserError("Yeni kaptan takımda olmalı.");
  await db.transaction(async (tx) => {
    await tx.update(teams).set({ captainId: memberId }).where(eq(teams.id, teamId));
    await tx.delete(teamInvites).where(and(eq(teamInvites.teamId, teamId), eq(teamInvites.status, "pending")));
    await tx.update(posts).set({ closed: true }).where(eq(posts.teamId, teamId));
  });
}

export async function archiveTeam(db: Db, actorId: string, teamId: string) {
  await ownTeam(db, actorId, teamId);
  const [active] = await db.select({ id: entries.id }).from(entries).innerJoin(tournaments, eq(tournaments.id, entries.tournamentId))
    .where(and(eq(entries.teamId, teamId), inArray(tournaments.status, ["registration", "playoff"])));
  if (active) throw new UserError("Takım bir turnuvada. Turnuva bitince kapatabilirsin.");
  await db.transaction(async (tx) => {
    await tx.update(teams).set({ archived: true }).where(eq(teams.id, teamId));
    await tx.delete(teamMembers).where(eq(teamMembers.teamId, teamId));
    await tx.delete(teamRequests).where(eq(teamRequests.teamId, teamId));
    await tx.delete(teamInvites).where(eq(teamInvites.teamId, teamId));
    await tx.update(posts).set({ closed: true }).where(eq(posts.teamId, teamId));
  });
}
