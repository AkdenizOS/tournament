"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type Db, getDb } from "@/db";
import { getAuth, getVisitor, requireUser } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { inviteId, keepInvite, readInvite } from "@/lib/invite";
import { championSkins, riotAssets } from "@/riot/assets";
import { getRiotClient } from "@/riot/client";
import { getRso } from "@/riot/rso";
import * as members from "@/services/members";
import * as posts from "@/services/posts";
import * as riot from "@/services/riot-link";
import * as teams from "@/services/teams";
import * as tournaments from "@/services/tournaments";

export type FormState = { ok?: string; error?: string };
type User = Awaited<ReturnType<typeof requireUser>>;

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
const all = (form: FormData, key: string) => form.getAll(key).map(String);
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new UserError(result.error.issues[0]?.message ?? "Formu kontrol et.");
  return result.data;
}
async function guard(work: () => Promise<string>): Promise<FormState> {
  try {
    return { ok: await work() };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    throw error;
  }
}
/** Oturum ister, işi yapar, sayfayı tazeler. */
async function run(work: (db: Db, user: User) => Promise<string>) {
  const user = await requireUser();
  return guard(async () => {
    const message = await work(await getDb(), user);
    revalidatePath("/", "layout");
    return message;
  });
}

// --- Oturum ---
const displayName = z.string().trim().min(2, "Adın en az 2 karakter olmalı.").max(40);
export async function signInGoogle(form: FormData) {
  await keepInvite(inviteId(form.get("davet")));
  const { url } = await (await getAuth()).api.signInSocial({ body: { provider: "google", callbackURL: "/giris", errorCallbackURL: "/giris" }, headers: await headers() });
  redirect(url!);
}
/** Google ile ilk girişten sonra: sitede görünecek ad. */
export async function joinCommunity(_: FormState, form: FormData): Promise<FormState> {
  const visitor = await getVisitor() ?? redirect("/giris");
  const result = await guard(async () => {
    const db = await getDb();
    await members.approve(db, visitor.id, parse(displayName, text(form, "name")));
    revalidatePath("/", "layout");
    return "";
  });
  if (result.error) return result;
  const invite = inviteId(form.get("davet")) ?? await readInvite();
  await keepInvite(null);
  redirect(invite ? `/davet/${invite}` : "/profil");
}
/** Ad adımından vazgeçen kişinin kaydı tutulmaz. */
export async function abandon() {
  const visitor = await getVisitor();
  if (visitor && !visitor.approved) await members.deleteMember(await getDb(), visitor.id);
  redirect("/");
}
export async function signOut() {
  await (await getAuth()).api.signOut({ headers: await headers() });
  redirect("/");
}

// --- Profil ve Riot ---
export async function saveProfile(_: FormState, form: FormData) {
  return run(async (db, user) => {
    await members.saveProfile(db, user.id, parse(members.profileInput, {
      primaryRole: text(form, "primaryRole"), secondaryRole: text(form, "secondaryRole"), bio: text(form, "bio"),
      visible: form.has("visible"), lookingForTeam: form.has("lookingForTeam"),
    }));
    return "Profilin kaydedildi.";
  });
}
export async function saveRoles(_: FormState, form: FormData) {
  return run(async (db, user) => {
    await members.saveRoles(db, user.id, parse(members.profileInput.pick({ primaryRole: true, secondaryRole: true }), { primaryRole: text(form, "primaryRole"), secondaryRole: text(form, "secondaryRole") }));
    return "";
  });
}
export async function setTeamRole(_: FormState, form: FormData) {
  return run(async (db, user) => { await teams.setTeamRole(db, user.id, text(form, "teamId"), text(form, "memberId"), text(form, "role")); return ""; });
}
export async function setAvailability(_: FormState, form: FormData) {
  const field = text(form, "field");
  return run(async (db, user) => {
    if (field !== "visible" && field !== "lookingForTeam") throw new UserError("Bilinmeyen ayar.");
    await members.setAvailability(db, user.id, field, text(form, "on") === "1");
    return "";
  });
}
export async function saveShowcase(_: FormState, form: FormData) {
  return run(async (db, user) => {
    if (form.has("clear")) { await members.saveShowcase(db, user.id, null, 0, []); return "Kartında yine en çok oynadığın şampiyon var."; }
    const id = Number(text(form, "champion")), { version, champions } = await riotAssets(), champion = champions[id];
    if (!champion) throw new UserError("Bu şampiyon bulunamadı.");
    const skins = await championSkins(version, champion).catch(() => { throw new UserError("Kostümler şu an yüklenemedi. Biraz sonra tekrar dene."); });
    const skin = Number(text(form, "skin"));
    await members.saveShowcase(db, user.id, id, skin, skins);
    return `${skins.find((s) => s.num === skin)!.name} vitrinde.`;
  });
}
function riotClient() {
  const client = getRiotClient();
  if (!client) throw new UserError("Riot bağlantısı henüz açılmadı.");
  return client;
}
export async function connectRiot(_: FormState, form: FormData) {
  return run(async (db, user) => {
    if (getRso()) throw new UserError("Hesabını Riot ile giriş yaparak bağla.");
    await members.limit(db, `riot:${user.id}`, 10, 600_000);
    const result = await riot.connect(db, riotClient(), user.id, text(form, "riotId"));
    return result === "linked" ? "LoL hesabın bağlandı." : "Bu hesap başka bir üyede görünüyor.";
  });
}
/** Anlaşmazlık ekranı açıkken birkaç saniyede bir çağrılır; simge bekleniyorsa hata saymaz. */
export async function pollRiot(): Promise<{ state: "waiting" | "linked" | "stopped"; message?: string }> {
  const user = await requireUser(), db = await getDb();
  try {
    await members.limit(db, `riot-bekle:${user.id}`, 120, 900_000);
    await riot.verifyLink(db, riotClient(), user.id);
  } catch (error) {
    if (error instanceof riot.IconPending) return { state: "waiting" };
    if (error instanceof UserError) return { state: "stopped", message: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  return { state: "linked" };
}
export async function refreshRiot(_: FormState, _form: FormData) {
  return run(async (db, user) => { await riot.refreshLink(db, riotClient(), user.id); return "Bilgilerin yenilendi."; });
}
export async function unlinkRiot(_: FormState, _form: FormData) {
  return run(async (db, user) => { await riot.unlink(db, user.id); return "Bağlantı kaldırıldı."; });
}
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  if (text(form, "confirm").trim() !== "SİL") return { error: "Onaylamak için kutuya SİL yaz." };
  const result = await run(async (db, user) => { await members.deleteMember(db, user.id); return ""; });
  if (result.error) return result;
  redirect("/");
}

// --- İlanlar ---
export async function createPost(_: FormState, form: FormData) {
  return run(async (db, user) => {
    await posts.createPost(db, user.id, parse(posts.postInput, {
      mode: text(form, "mode"), roles: all(form, "roles"), slots: text(form, "slots"), hours: text(form, "hours"), note: text(form, "note"), teamId: text(form, "teamId"),
    }));
    return "İlanın yayında.";
  });
}
export async function closePost(_: FormState, form: FormData) {
  return run(async (db, user) => { await posts.closePost(db, user.id, text(form, "postId")); return "İlan kapandı."; });
}
export async function requestJoin(_: FormState, form: FormData) {
  return run(async (db, user) => {
    await posts.requestJoin(db, user.id, text(form, "postId"), text(form, "role"), text(form, "message"));
    return "İsteğin gönderildi.";
  });
}
export async function answerRequest(_: FormState, form: FormData) {
  const accept = text(form, "answer") === "yes";
  return run(async (db, user) => { await posts.answerRequest(db, user.id, text(form, "requestId"), accept); return accept ? "Kabul edildi." : "Reddedildi."; });
}

// --- Takımlar ---
export async function createTeam(_: FormState, form: FormData): Promise<FormState> {
  let id = "";
  const result = await run(async (db, user) => {
    id = await teams.createTeam(db, user.id, parse(teams.teamInput, { name: text(form, "name"), tag: text(form, "tag") }));
    return "";
  });
  if (result.error) return result;
  redirect(`/takimlar/${id}`);
}
export async function requestTeam(_: FormState, form: FormData) {
  const teamId = text(form, "teamId");
  return run(async (db, user) => {
    if (text(form, "do") === "cancel") { await teams.cancelRequest(db, user.id, teamId); return "İsteğini geri çektin."; }
    await members.limit(db, `takim-istek:${user.id}`, 20, 3_600_000);
    await teams.requestTeam(db, user.id, teamId);
    return "İsteğin kaptana gitti.";
  });
}
export async function answerTeamRequest(_: FormState, form: FormData) {
  const accept = text(form, "answer") === "yes";
  return run(async (db, user) => { await teams.answerTeamRequest(db, user.id, text(form, "requestId"), accept); return accept ? "Takıma alındı." : "İstek reddedildi."; });
}
export async function inviteAction(_: FormState, form: FormData) {
  const teamId = text(form, "teamId"), memberId = text(form, "memberId");
  return run(async (db, user) => {
    switch (text(form, "do")) {
      case "send": await members.limit(db, `takim-davet:${user.id}`, 30, 3_600_000); await teams.inviteMember(db, user.id, teamId, memberId); return "Davet gönderildi.";
      case "cancel": await teams.cancelInvite(db, user.id, teamId, memberId); return "Davet geri çekildi.";
      case "accept": await teams.answerInvite(db, user.id, teamId, true); return "Takıma katıldın.";
      case "decline": await teams.answerInvite(db, user.id, teamId, false); return "Daveti reddettin.";
      default: throw new UserError("Bilinmeyen işlem.");
    }
  });
}
export async function teamAction(_: FormState, form: FormData) {
  const teamId = text(form, "teamId"), memberId = text(form, "memberId");
  return run(async (db, user) => {
    switch (text(form, "do")) {
      case "leave": await teams.removeMember(db, user.id, teamId, user.id); return "Takımdan ayrıldın.";
      case "remove": await teams.removeMember(db, user.id, teamId, memberId); return "Oyuncu çıkarıldı.";
      case "transfer": await teams.transferCaptain(db, user.id, teamId, memberId); return "Kaptanlık devredildi.";
      case "archive": await teams.archiveTeam(db, user.id, teamId); return "Takım kapatıldı.";
      default: throw new UserError("Bilinmeyen işlem.");
    }
  });
}

// --- Turnuvalar ---
/** Formdaki saat Türkiye saatidir. */
const localDate = (value: string) => {
  const date = new Date(`${value}:00+03:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
};
const tournamentFields = (form: FormData) => parse(tournaments.tournamentInput, {
  ...Object.fromEntries(["name", "description", "bestOf", "finalBestOf", "maxTeams"].map((k) => [k, text(form, k)])), startsAt: localDate(text(form, "startsAt")),
});
export async function createTournament(_: FormState, form: FormData): Promise<FormState> {
  let id = "";
  const result = await run(async (db, user) => {
    id = await tournaments.createTournament(db, user, tournamentFields(form));
    return "";
  });
  if (result.error) return result;
  redirect(`/turnuvalar/${id}`);
}
export async function registerTeam(_: FormState, form: FormData) {
  return run(async (db, user) => {
    await tournaments.registerTeam(db, user, text(form, "tournamentId"), text(form, "teamId"), all(form, "roster"));
    return "Takımın kaydoldu.";
  });
}
export async function withdrawTeam(_: FormState, form: FormData) {
  return run(async (db, user) => { await tournaments.withdrawTeam(db, user, text(form, "entryId")); return "Kayıt silindi."; });
}
export async function tournamentAction(_: FormState, form: FormData) {
  const id = text(form, "tournamentId");
  return run(async (db, user) => {
    switch (text(form, "do")) {
      case "start": await tournaments.startTournament(db, user, id); return "Kura çekildi, eşleşmeler hazır.";
      case "edit": await tournaments.updateTournament(db, user, id, tournamentFields(form)); return "Değişiklikler kaydedildi.";
      case "add": await tournaments.addTeam(db, user, id, text(form, "teamId")); return "Takım eklendi.";
      case "reopen": await tournaments.reopenRegistration(db, user, id); return "Kura geri alındı, kayıt açık.";
      case "forfeit": await tournaments.forfeitTeam(db, user, text(form, "entryId")); return "Takım çekildi, rakibi tur atlar.";
      case "finish": await tournaments.finishTournament(db, user, id); return "Turnuva tamamlandı.";
      case "broadcast": await tournaments.setBroadcast(db, user, id, text(form, "channel"), text(form, "caster") || null); return "Yayın bilgisi kaydedildi.";
      case "cancel": await tournaments.cancelTournament(db, user, id); return "Turnuva iptal edildi.";
      default: throw new UserError("Bilinmeyen işlem.");
    }
  });
}
const score = (form: FormData, key: string) => parse(z.string().regex(/^\d$/, "Skoru yaz.").transform(Number), text(form, key));
export async function matchAction(_: FormState, form: FormData) {
  const id = text(form, "matchId");
  return run(async (db, user) => {
    switch (text(form, "do")) {
      case "report": await tournaments.reportMatch(db, user, id, score(form, "home"), score(form, "away")); return "Sonuç rakip kaptanın onayına gitti.";
      case "agree": await tournaments.answerReport(db, user, id, true); return "Sonuç onaylandı.";
      case "dispute": await tournaments.answerReport(db, user, id, false); return "İtirazın yöneticilere iletildi.";
      case "resolve": await tournaments.resolveMatch(db, user, id, score(form, "home"), score(form, "away")); return "Sonuç kaydedildi.";
      case "reset": await tournaments.resetMatch(db, user, id); return "Sonuç silindi.";
      case "live": await tournaments.setLive(db, user, id, true); return "Maç yayında görünüyor.";
      case "offline": await tournaments.setLive(db, user, id, false); return "Yayın kapandı.";
      case "schedule": {
        const at = text(form, "at");
        await tournaments.scheduleMatch(db, user, id, at ? localDate(at) ?? null : null, text(form, "lobbyCode"));
        return "Maç bilgisi kaydedildi.";
      }
      default: throw new UserError("Bilinmeyen işlem.");
    }
  });
}
