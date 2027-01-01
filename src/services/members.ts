import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { profiles, teamMembers, teams, throttle, user } from "@/db/schema";
import { ROLES } from "@/domain/options";
import { UserError } from "@/lib/errors";
import { assertNotPlaying } from "./riot-link";

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const profileInput = z.object({
  primaryRole: z.enum(keys(ROLES)),
  secondaryRole: z.enum(keys(ROLES)),
  bio: z.string().trim().max(280, "Tanıtım en fazla 280 karakter olabilir."),
  visible: z.boolean(),
  lookingForTeam: z.boolean(),
});
/** "Fark etmez" diyenin ikinci tercihi olmaz; aynı rol iki kez seçilmez. */
const rolePair = (primaryRole: string, secondaryRole: string) => ({ primaryRole, secondaryRole: primaryRole === "fill" || primaryRole === secondaryRole ? "fill" : secondaryRole });
export async function saveRoles(db: Db, userId: string, input: Pick<z.infer<typeof profileInput>, "primaryRole" | "secondaryRole">) {
  const set = rolePair(input.primaryRole, input.secondaryRole);
  await db.insert(profiles).values({ userId, ...set }).onConflictDoUpdate({ target: profiles.userId, set });
}
export async function saveProfile(db: Db, userId: string, data: z.infer<typeof profileInput>) {
  const input = { ...data, ...rolePair(data.primaryRole, data.secondaryRole) };
  await db.insert(profiles).values({ userId, ...input }).onConflictDoUpdate({ target: profiles.userId, set: input });
}

/** Kartın iki anahtarı. Takım aradığını söyleyen üye listede de görünür. */
export async function setAvailability(db: Db, userId: string, field: "visible" | "lookingForTeam", on: boolean) {
  const set = field === "visible" ? { visible: on } : on ? { lookingForTeam: true, visible: true } : { lookingForTeam: false };
  await db.insert(profiles).values({ userId, ...set }).onConflictDoUpdate({ target: profiles.userId, set });
}

/** champion boşsa vitrin kapanır, kart en çok oynanan şampiyona döner. Kostümün var olduğunu skins ile doğrular. */
export async function saveShowcase(db: Db, userId: string, champion: number | null, skin: number, skins: { num: number }[]) {
  if (champion !== null && !skins.some((s) => s.num === skin)) throw new UserError("Bu kostüm bulunamadı. Listeden birini seç.");
  const row = { showcaseChampion: champion, showcaseSkin: champion === null ? 0 : skin };
  await db.insert(profiles).values({ userId, ...row }).onConflictDoUpdate({ target: profiles.userId, set: row });
}

/** Sabit pencereli deneme sınırı. Sınır aşılınca hata verir. */
export async function limit(db: Db, key: string, max: number, windowMs: number) {
  const now = new Date(), resetAt = new Date(now.getTime() + windowMs);
  const [row] = await db.insert(throttle).values({ key, count: 1, resetAt }).onConflictDoUpdate({
    target: throttle.key,
    set: {
      count: sql`case when ${throttle.resetAt} < now() then 1 else ${throttle.count} + 1 end`,
      resetAt: sql`case when ${throttle.resetAt} < now() then excluded.reset_at else ${throttle.resetAt} end`,
    },
  }).returning();
  if (row!.count > max) throw new UserError("Çok fazla deneme yaptın. Biraz bekleyip tekrar dene.");
}

/** Kaydı üyeliğe çevirir. */
export async function approve(db: Db, userId: string, name: string) {
  await db.update(user).set({ approved: true, name }).where(eq(user.id, userId));
}

export async function deleteMember(db: Db, userId: string) {
  await assertNotPlaying(db, userId);
  const led = await db.select({ id: teams.id, name: teams.name }).from(teams).where(and(eq(teams.captainId, userId), eq(teams.archived, false)));
  for (const team of led) {
    const [n] = await db.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, team.id));
    if (n!.n > 1) throw new UserError(`Önce ${team.name} kaptanlığını devret veya takımı kapat.`);
  }
  await db.transaction(async (tx) => {
    for (const team of led) await tx.update(teams).set({ archived: true }).where(eq(teams.id, team.id));
    await tx.delete(user).where(eq(user.id, userId));
  });
}
