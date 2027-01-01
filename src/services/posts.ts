import { and, count, eq, gt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { postRequests, posts, riotAccounts, teamInvites, teamMembers, teamRequests, teams } from "@/db/schema";
import { MAX_SLOTS, MODES, ROLES } from "@/domain/options";
import { UserError } from "@/lib/errors";
import { MAX_MEMBERS, ownTeam } from "./teams";

export const postInput = z.object({
  mode: z.enum(Object.keys(MODES) as [keyof typeof MODES]),
  roles: z.array(z.enum(Object.keys(ROLES) as [keyof typeof ROLES])).min(1, "En az bir rol seç."),
  slots: z.coerce.number().int().min(1).max(9),
  hours: z.coerce.number().refine((h) => [3, 24, 72].includes(h), "Geçerli bir süre seç."),
  note: z.string().trim().max(200, "Not en fazla 200 karakter olabilir."),
  /** Doluysa o takımın kadrosuna oyuncu aranır. */
  teamId: z.string().optional().transform((id) => id || null),
});

async function requireRiot(db: Db, userId: string) {
  const [row] = await db.select({ id: riotAccounts.userId }).from(riotAccounts).where(eq(riotAccounts.userId, userId));
  if (!row) throw new UserError("Önce profilinden Riot hesabını bağla.");
}

export async function createPost(db: Db, userId: string, input: Omit<z.infer<typeof postInput>, "teamId"> & { teamId?: string | null }) {
  await requireRiot(db, userId);
  if (input.slots > MAX_SLOTS[input.mode]) throw new UserError(`${MODES[input.mode]} için en fazla ${MAX_SLOTS[input.mode]} kişi arayabilirsin.`);
  const [open] = await db.select({ n: count() }).from(posts).where(and(eq(posts.userId, userId), eq(posts.closed, false), gt(posts.expiresAt, new Date())));
  if (open!.n >= 3) throw new UserError("Aynı anda en fazla 3 açık ilanın olabilir.");
  if (input.teamId) {
    await ownTeam(db, userId, input.teamId);
    const [team] = await db.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, input.teamId));
    if (team!.n + input.slots > MAX_MEMBERS) throw new UserError(`Takımda en fazla ${MAX_MEMBERS} kişi olabilir.`);
  }
  const { hours, ...rest } = input;
  await db.insert(posts).values({ userId, ...rest, expiresAt: new Date(Date.now() + hours * 3_600_000) });
}

export async function closePost(db: Db, userId: string, postId: string) {
  const rows = await db.update(posts).set({ closed: true }).where(and(eq(posts.id, postId), eq(posts.userId, userId))).returning();
  if (!rows.length) throw new UserError("Bu ilanı yalnızca sahibi kapatabilir.");
}

export async function requestJoin(db: Db, userId: string, postId: string, role: string, message: string) {
  await requireRiot(db, userId);
  const [post] = await db.select().from(posts).where(eq(posts.id, postId));
  if (!post || post.closed || post.expiresAt < new Date()) throw new UserError("Bu ilan kapanmış.");
  if (post.userId === userId) throw new UserError("Kendi ilanına katılamazsın.");
  if (!(role in ROLES)) throw new UserError("Bir rol seç.");
  if (post.teamId) {
    const [member] = await db.select({ id: teamMembers.userId }).from(teamMembers).where(and(eq(teamMembers.teamId, post.teamId), eq(teamMembers.userId, userId)));
    if (member) throw new UserError("Zaten bu takımdasın.");
  }
  const rows = await db.insert(postRequests).values({ postId, userId, role, message: message.trim().slice(0, 200) }).onConflictDoNothing().returning();
  if (!rows.length) throw new UserError("Bu ilana zaten istek gönderdin.");
}

export async function answerRequest(db: Db, userId: string, requestId: string, accept: boolean) {
  await db.transaction(async (tx) => {
    const [found] = await tx.select({ postId: postRequests.postId }).from(postRequests).where(eq(postRequests.id, requestId));
    const [post] = found ? await tx.select().from(posts).where(eq(posts.id, found.postId)).for("update") : [];
    if (!post || post.userId !== userId) throw new UserError("Bu isteği yalnızca ilan sahibi yanıtlayabilir.");
    const [request] = await tx.select().from(postRequests).where(eq(postRequests.id, requestId));
    if (request?.status !== "pending") throw new UserError("Bu istek zaten yanıtlanmış.");
    const [taken] = await tx.select({ n: count() }).from(postRequests).where(and(eq(postRequests.postId, post.id), eq(postRequests.status, "accepted")));
    if (accept && taken!.n >= post.slots) throw new UserError("İlandaki yerler doldu.");
    if (accept && post.teamId) {
      const [team] = await tx.select().from(teams).where(and(eq(teams.id, post.teamId), eq(teams.captainId, userId), eq(teams.archived, false))).for("update");
      if (!team) throw new UserError("Takıma yalnızca kaptanı oyuncu alabilir.");
      const members = await tx.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, team.id));
      if (members.length >= MAX_MEMBERS) throw new UserError("Takım dolu.");
      await tx.insert(teamMembers).values({ teamId: team.id, userId: request.userId }).onConflictDoNothing();
      await tx.delete(teamRequests).where(and(eq(teamRequests.teamId, team.id), eq(teamRequests.userId, request.userId)));
      await tx.delete(teamInvites).where(and(eq(teamInvites.teamId, team.id), eq(teamInvites.userId, request.userId)));
    }
    await tx.update(postRequests).set({ status: accept ? "accepted" : "declined" }).where(eq(postRequests.id, requestId));
    if (accept && taken!.n + 1 >= post.slots) await tx.update(posts).set({ closed: true }).where(eq(posts.id, post.id));
  });
}
