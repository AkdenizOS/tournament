import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Db, openPglite } from "@/db";
import { championMasteries, entries, matches, playedMatches, postRequests, posts, profiles, riotAccounts, teamInvites, teamMembers, teamRequests, tournaments, user } from "@/db/schema";
import { type RiotClient, liveClient } from "@/riot/client";
import { fakeClient } from "./fake-riot";
import { authorizeUrl, identify } from "@/riot/rso";
import { syncStats } from "@/services/stats";
import { UserError } from "@/lib/errors";
import { deleteMember, limit, saveProfile, saveRoles, saveShowcase, setAvailability } from "@/services/members";
import { answerRequest, createPost, requestJoin } from "@/services/posts";
import { connect, linkVerified, unlink, verifyLink } from "@/services/riot-link";
import { answerInvite, answerTeamRequest, archiveTeam, cancelInvite, createTeam, inviteMember, removeMember, requestTeam, setTeamRole, transferCaptain } from "@/services/teams";
import * as T from "@/services/tournaments";

let db: Db, close: () => Promise<void>, n = 0;
beforeAll(async () => { ({ db, close } = await openPglite()); });
afterAll(() => close());
const admin = { id: "", role: "admin" };
const member = (id: string) => ({ id, role: "member" });
async function person(linked = true) {
  const id = `u${++n}`;
  await db.insert(user).values({ id, name: id, email: `${id}@x.test` });
  if (linked) await db.insert(riotAccounts).values({ userId: id, puuid: `p-${id}`, gameName: id, tagLine: "TR1", iconId: 1, level: 30 });
  return id;
}
async function squad() {
  const ids = await Promise.all(Array.from({ length: 5 }, () => person()));
  const teamId = await createTeam(db, ids[0]!, { name: `Takım ${ids[0]}`, tag: `T${n}` });
  await db.insert(teamMembers).values(ids.slice(1).map((userId) => ({ teamId, userId })));
  return { teamId, captain: ids[0]!, ids };
}
async function tournament(count: number, maxTeams = 8) {
  const id = await T.createTournament(db, admin, { name: `Kupa ${++n}`, description: "", bestOf: 3, maxTeams, startsAt: new Date() });
  const squads = [];
  for (let i = 0; i < count; i++) {
    const s = await squad();
    await T.registerTeam(db, member(s.captain), id, s.teamId, s.ids);
    squads.push(s);
  }
  return { id, squads };
}
const games = (id: string) => db.select().from(matches).where(eq(matches.tournamentId, id));
beforeEach(async () => { admin.id ||= await person(); });

describe("Riot bağlantısı", () => {
  const live = (iconId: number) => liveClient("anahtar", (async (url: string) => {
    const body = url.includes("/accounts/") ? { puuid: "gercek", gameName: "Ahri", tagLine: "TR1" }
      : url.includes("/summoners/") ? { profileIconId: iconId, summonerLevel: 77 }
      : url.includes("/entries/") ? [{ queueType: "RANKED_SOLO_5x5", tier: "GOLD", rank: "II", leaguePoints: 40, wins: 5, losses: 4 }]
      : [{ championId: 103, championPoints: 9000, championLevel: 7, lastPlayTime: 1 }];
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch);
  const link = async (u: string) => (await db.select().from(riotAccounts).where(eq(riotAccounts.userId, u)))[0];
  const challenge = async (u: string) => (await db.query.riotChallenges.findFirst({ where: (c, { eq }) => eq(c.userId, u) }))!;
  it("Riot ID yazınca hemen bağlar, kanıtlanmamış sayar", async () => {
    const a = await person(false);
    expect(await connect(db, live(500), a, "Ahri#TR1")).toBe("linked");
    expect(await link(a)).toMatchObject({ puuid: "gercek", level: 77, solo: { tier: "GOLD", division: "II" }, flex: null, verifiedAt: null });
  });
  it("anlaşmazlıkta simgeyi değiştiren alır, kanıtlı hesap bir daha devralınamaz", async () => {
    const [owner] = await db.select().from(riotAccounts).where(eq(riotAccounts.puuid, "gercek"));
    const b = await person(false), c = await person(false);
    expect(await connect(db, live(500), b, "Ahri#TR1")).toBe("disputed");
    expect(await link(b)).toBeUndefined();
    expect((await challenge(b)).currentIconId).toBe(500);
    await expect(verifyLink(db, live(500), b)).rejects.toThrow("Simge");
    expect(await link(owner!.userId)).toBeDefined();
    await verifyLink(db, live((await challenge(b)).iconId), b);
    expect(await link(owner!.userId)).toBeUndefined();
    expect((await link(b))!.verifiedAt).toBeInstanceOf(Date);
    await expect(connect(db, live(500), c, "Ahri#TR1")).rejects.toThrow("doğrulanmış");
    // Sahibi aynı hesabı yeniden yazarsa kanıtı kaybolmaz.
    await connect(db, live(500), b, "Ahri#TR1");
    expect((await link(b))!.verifiedAt).toBeInstanceOf(Date);
  });
  it("Riot girişi kodu hesaba çevirir, başkasının hesabını vermez", async () => {
    const rso = { clientId: "id", clientSecret: "gizli", redirectUri: "https://site.test/riot/donus" };
    expect(Object.fromEntries(new URL(authorizeUrl(rso, "s1")).searchParams)).toMatchObject({ client_id: "id", redirect_uri: rso.redirectUri, response_type: "code", state: "s1" });
    const calls: [string, RequestInit][] = [];
    const found = await identify(rso, "kod", (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Response(JSON.stringify(url.endsWith("/token") ? { access_token: "jeton" } : { puuid: "rso", gameName: "Lux", tagLine: "TR1" }));
    }) as unknown as typeof fetch);
    expect(String(calls[0]![1].body)).toContain("grant_type=authorization_code&code=kod");
    expect(calls[0]![1].headers).toEqual({ Authorization: `Basic ${btoa("id:gizli")}` });
    expect(calls[1]![1].headers).toEqual({ Authorization: "Bearer jeton" });
    const a = await person(false), b = await person(false);
    await linkVerified(db, live(1), a, found);
    await expect(linkVerified(db, live(1), b, found)).rejects.toThrow("doğrulanmış");
    await expect(identify(rso, "x", (async () => new Response("", { status: 400 })) as unknown as typeof fetch)).rejects.toThrow("tamamlanamadı");
  });
  it("istenen simge hiçbir zaman mevcut simge olmaz", async () => {
    const a = await person(false);
    await db.update(riotAccounts).set({ verifiedAt: null }).where(eq(riotAccounts.puuid, "gercek"));
    for (let i = 0; i < 29; i++) {
      await connect(db, live(i), a, "Ahri#TR1");
      expect((await challenge(a)).iconId).not.toBe(i);
    }
  });
  it("bozuk Riot ID'yi ve Riot hatalarını anlaşılır mesajla reddeder", async () => {
    await expect(connect(db, fakeClient(), admin.id, "etiketsiz")).rejects.toThrow("Ad#TR1");
    const failing = liveClient("x", (async () => new Response("", { status: 404 })) as unknown as typeof fetch);
    await expect(connect(db, failing, admin.id, "Yok#TR1")).rejects.toThrow("bulunamadı");
  });
});

describe("istatistikler", () => {
  const counts = async (u: string) => [(await db.select().from(championMasteries).where(eq(championMasteries.userId, u))).length, (await db.select().from(playedMatches).where(eq(playedMatches.userId, u))).length];
  const expire = (u: string) => db.update(riotAccounts).set({ statsAt: new Date(0) }).where(eq(riotAccounts.userId, u));
  it("aynı anda tek kez çeker, bilinen maçı yeniden sormaz, bağlantı kalkınca siler", async () => {
    const a = await person(), asked: string[] = [], demo = fakeClient();
    const client: RiotClient = { ...demo, match: (id, p) => { asked.push(id); return demo.match(id, p); } };
    expect((await Promise.all([syncStats(db, client, a), syncStats(db, client, a)])).sort()).toEqual([false, true]);
    expect(await counts(a)).toEqual([24, 20]);
    await expire(a);
    expect(await syncStats(db, client, a)).toBe(true);
    expect(asked).toHaveLength(20);
    await unlink(db, a);
    expect(await counts(a)).toEqual([0, 0]);
  });
  it("Riot sınırında aldığını saklar, sonra kaldığı yerden sürer", async () => {
    const a = await person(), demo = fakeClient();
    let left = 7;
    const limited: RiotClient = { ...demo, match: async (id, p) => { if (left-- <= 0) throw new UserError("sınır"); return demo.match(id, p); } };
    expect(await syncStats(db, limited, a)).toBe(false);
    expect((await counts(a))[1]).toBe(5);
    await expire(a);
    await syncStats(db, demo, a);
    expect((await counts(a))[1]).toBe(20);
  });
  it("özel oyunu, Arena'yı ve baştan alınan maçı saymaz", async () => {
    const game = (info: object, player: object = {}) => liveClient("x", (async () => new Response(JSON.stringify({ info: { queueId: 420, gameMode: "CLASSIC", gameDuration: 1800, gameStartTimestamp: 1, ...info,
      participants: [{ puuid: "p", championId: 33, win: true, kills: 1, deaths: 2, assists: 3, totalMinionsKilled: 10, neutralMinionsKilled: 90, teamPosition: "JUNGLE", gameEndedInEarlySurrender: false, ...player }] } }))) as unknown as typeof fetch).match("TR1_1", "p");
    expect(await game({})).toMatchObject({ championId: 33, role: "jungle", cs: 100, win: true });
    expect(await game({ queueId: 0 })).toBeNull();
    expect(await game({ gameMode: "CHERRY" })).toBeNull();
    expect(await game({}, { gameEndedInEarlySurrender: true })).toBeNull();
  });
});

it("rol tercihinde aynı rol iki kez durmaz, fark etmez diyenin ikinci tercihi olmaz", async () => {
  const a = await person(), row = async () => (await db.select().from(profiles).where(eq(profiles.userId, a)))[0];
  await saveRoles(db, a, { primaryRole: "jungle", secondaryRole: "mid" });
  expect(await row()).toMatchObject({ primaryRole: "jungle", secondaryRole: "mid" });
  await saveRoles(db, a, { primaryRole: "mid", secondaryRole: "mid" });
  expect(await row()).toMatchObject({ primaryRole: "mid", secondaryRole: "fill" });
  await saveRoles(db, a, { primaryRole: "fill", secondaryRole: "top" });
  expect(await row()).toMatchObject({ primaryRole: "fill", secondaryRole: "fill" });
});
it("takım rolü tam kadroda seçilir, dolu rolde oyuncular yer değiştirir", async () => {
  const s = await squad(), roles = async () => new Map((await db.select().from(teamMembers).where(eq(teamMembers.teamId, s.teamId))).map((m) => [m.userId, m.role]));
  await setTeamRole(db, s.captain, s.teamId, s.captain, "mid");
  const first = await roles(), rival = s.ids.find((id) => first.get(id) === "top")!;
  expect([...first.values()].sort()).toEqual(["adc", "jungle", "mid", "support", "top"]);
  await setTeamRole(db, s.captain, s.teamId, s.captain, "top");
  const second = await roles();
  expect([second.get(s.captain), second.get(rival)]).toEqual(["top", "mid"]);
  const [x, y] = s.ids.filter((id) => id !== s.captain);
  await expect(setTeamRole(db, x!, s.teamId, y!, "adc")).rejects.toThrow("kaptanı");
  await expect(setTeamRole(db, await person(), s.teamId, x!, "adc")).rejects.toThrow("kaptanı");
  await expect(setTeamRole(db, s.captain, s.teamId, x!, "fill")).rejects.toThrow("rol seç");
  await removeMember(db, s.captain, s.teamId, y!);
  await expect(setTeamRole(db, x!, s.teamId, x!, "adc")).rejects.toThrow("beş kişi");
});
it("takım aradığını açan üye listede görünür; kapatınca tanıtımı ve rolleri durur", async () => {
  const a = await person(), row = async () => (await db.select().from(profiles).where(eq(profiles.userId, a)))[0];
  await setAvailability(db, a, "lookingForTeam", true);
  expect(await row()).toMatchObject({ lookingForTeam: true, visible: true });
  await saveProfile(db, a, { primaryRole: "mid", secondaryRole: "top", bio: "Selam", visible: true, lookingForTeam: true });
  await setAvailability(db, a, "lookingForTeam", false);
  await setAvailability(db, a, "visible", false);
  expect(await row()).toMatchObject({ lookingForTeam: false, visible: false, primaryRole: "mid", secondaryRole: "top", bio: "Selam" });
});

describe("ilanlar", () => {
  const input = { mode: "solo" as const, roles: ["mid" as const], slots: 1, hours: 3, note: "" };
  it("yer dolunca ilan kapanır, yalnızca sahibi yanıtlar", async () => {
    const [owner, a, b] = [await person(), await person(), await person()];
    await createPost(db, owner, input);
    const [post] = await db.select().from(posts).where(eq(posts.userId, owner));
    await requestJoin(db, a, post!.id, "mid", "");
    await requestJoin(db, b, post!.id, "mid", "");
    await expect(requestJoin(db, a, post!.id, "mid", "")).rejects.toThrow("zaten");
    await expect(requestJoin(db, owner, post!.id, "mid", "")).rejects.toThrow("Kendi");
    const reqs = await db.select().from(postRequests).where(eq(postRequests.postId, post!.id));
    await expect(answerRequest(db, a, reqs[0]!.id, true)).rejects.toThrow("ilan sahibi");
    await answerRequest(db, owner, reqs[0]!.id, true);
    await expect(answerRequest(db, owner, reqs[1]!.id, true)).rejects.toThrow("doldu");
    expect((await db.select().from(posts).where(eq(posts.id, post!.id)))[0]!.closed).toBe(true);
  });
  it("moda göre kişi sınırı ve Riot bağlantısı ister", async () => {
    await expect(createPost(db, await person(), { ...input, slots: 2 })).rejects.toThrow("en fazla 1");
    await expect(createPost(db, await person(false), input)).rejects.toThrow("Riot hesabını");
  });
  const teamPost = async (s: Awaited<ReturnType<typeof squad>>, slots = 2) => {
    await createPost(db, s.captain, { ...input, mode: "custom", slots, teamId: s.teamId });
    return (await db.select().from(posts).where(eq(posts.teamId, s.teamId)))[0]!;
  };
  const roster = async (teamId: string) => (await db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId))).map((m) => m.userId);
  it("takım ilanını yalnızca kaptan açar; kabul edilen kadroya girer, reddedilen girmez", async () => {
    const s = await squad(), [a, b] = [await person(), await person()];
    await expect(createPost(db, s.ids[1]!, { ...input, mode: "custom", teamId: s.teamId })).rejects.toThrow("kaptanı");
    await expect(teamPost(s, 6)).rejects.toThrow("en fazla 10");
    const post = await teamPost(s);
    await expect(requestJoin(db, s.ids[1]!, post.id, "mid", "")).rejects.toThrow("Zaten bu takımdasın");
    await requestTeam(db, a, s.teamId);
    for (const id of [a, b]) await requestJoin(db, id, post.id, "mid", "");
    expect(await roster(s.teamId)).not.toContain(a);
    const reqs = await db.select().from(postRequests).where(eq(postRequests.postId, post.id)), of = (id: string) => reqs.find((r) => r.userId === id)!.id;
    await answerRequest(db, s.captain, of(a), true);
    await answerRequest(db, s.captain, of(b), false);
    expect(await roster(s.teamId)).toContain(a);
    expect(await roster(s.teamId)).not.toContain(b);
    expect(await db.select().from(teamRequests).where(eq(teamRequests.userId, a))).toHaveLength(0);
  });
  it("günlük ilan kadroya dokunmaz; kaptan değişince takım ilanı kapanır ve eski kaptan oyuncu alamaz", async () => {
    const s = await squad(), a = await person();
    await createPost(db, s.captain, input);
    const [daily] = await db.select().from(posts).where(eq(posts.userId, s.captain));
    await requestJoin(db, a, daily!.id, "mid", "");
    await answerRequest(db, s.captain, (await db.select().from(postRequests).where(eq(postRequests.postId, daily!.id)))[0]!.id, true);
    expect(await roster(s.teamId)).not.toContain(a);
    const post = await teamPost(s);
    await requestJoin(db, a, post.id, "mid", "");
    await transferCaptain(db, s.captain, s.teamId, s.ids[1]!);
    expect((await db.select().from(posts).where(eq(posts.id, post.id)))[0]!.closed).toBe(true);
    await expect(answerRequest(db, s.captain, (await db.select().from(postRequests).where(eq(postRequests.postId, post.id)))[0]!.id, true)).rejects.toThrow("kaptanı");
    expect(await roster(s.teamId)).not.toContain(a);
  });
});

describe("takıma katılma", () => {
  const roster = async (teamId: string) => (await db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId))).map((m) => m.userId);
  const request = async (userId: string) => (await db.select().from(teamRequests).where(eq(teamRequests.userId, userId)))[0];
  it("istek tek başına takıma sokmaz, yalnızca kaptan onaylar", async () => {
    const s = await squad(), a = await person();
    await requestTeam(db, a, s.teamId);
    expect(await roster(s.teamId)).not.toContain(a);
    await expect(requestTeam(db, a, s.teamId)).rejects.toThrow("zaten istek");
    const id = (await request(a))!.id;
    for (const other of [a, s.ids[1]!]) await expect(answerTeamRequest(db, other, id, true)).rejects.toThrow("kaptanı");
    await answerTeamRequest(db, s.captain, id, true);
    expect(await roster(s.teamId)).toContain(a);
    await expect(answerTeamRequest(db, s.captain, id, true)).rejects.toThrow("artık yok");
    await expect(requestTeam(db, a, s.teamId)).rejects.toThrow("Zaten bu takımdasın");
  });
  it("reddedilen üye bir gün bekler", async () => {
    const s = await squad(), a = await person();
    await requestTeam(db, a, s.teamId);
    await answerTeamRequest(db, s.captain, (await request(a))!.id, false);
    await expect(requestTeam(db, a, s.teamId)).rejects.toThrow("Bir gün sonra");
    await db.update(teamRequests).set({ changedAt: new Date(Date.now() - 25 * 3_600_000) }).where(eq(teamRequests.userId, a));
    await requestTeam(db, a, s.teamId);
    expect((await request(a))!.status).toBe("pending");
  });
  it("LoL hesabı ister, dolu takımda onayı durdurur, kapanan takımın isteklerini siler", async () => {
    const s = await squad(), a = await person();
    await expect(requestTeam(db, await person(false), s.teamId)).rejects.toThrow("LoL hesabını");
    await requestTeam(db, a, s.teamId);
    const extra = await Promise.all(Array.from({ length: 5 }, () => person()));
    await db.insert(teamMembers).values(extra.map((userId) => ({ teamId: s.teamId, userId })));
    await expect(answerTeamRequest(db, s.captain, (await request(a))!.id, true)).rejects.toThrow("dolu");
    await archiveTeam(db, s.captain, s.teamId);
    expect(await request(a)).toBeUndefined();
  });
});

describe("takıma davet", () => {
  const roster = async (teamId: string) => (await db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId))).map((m) => m.userId);
  const invite = async (userId: string) => (await db.select().from(teamInvites).where(eq(teamInvites.userId, userId)))[0];
  const listed = async () => {
    const id = await person();
    await db.update(user).set({ approved: true }).where(eq(user.id, id));
    await db.insert(profiles).values({ userId: id, visible: true });
    return id;
  };
  it("yalnızca kaptan davet eder, üye kabul edince girer", async () => {
    const s = await squad(), a = await listed(), b = await listed();
    await expect(inviteMember(db, s.ids[1]!, s.teamId, a)).rejects.toThrow("kaptanı");
    await inviteMember(db, s.captain, s.teamId, a);
    expect(await roster(s.teamId)).not.toContain(a);
    await expect(inviteMember(db, s.captain, s.teamId, a)).rejects.toThrow("zaten davet");
    await expect(requestTeam(db, a, s.teamId)).rejects.toThrow("Daveti kabul et");
    for (const other of [b, s.captain]) await expect(answerInvite(db, other, s.teamId, true)).rejects.toThrow("artık yok");
    await answerInvite(db, a, s.teamId, true);
    expect(await roster(s.teamId)).toContain(a);
    expect(await invite(a)).toBeUndefined();
    await expect(inviteMember(db, s.captain, s.teamId, a)).rejects.toThrow("zaten takımda");
    await requestTeam(db, b, s.teamId);
    await expect(inviteMember(db, s.captain, s.teamId, b)).rejects.toThrow("İsteğini onayla");
  });
  it("listede görünmeyeni davet ettirmez, reddeden bir gün davet edilmez", async () => {
    const s = await squad(), a = await listed();
    await expect(inviteMember(db, s.captain, s.teamId, await person())).rejects.toThrow("listede görünmüyor");
    await inviteMember(db, s.captain, s.teamId, a);
    await answerInvite(db, a, s.teamId, false);
    expect(await roster(s.teamId)).not.toContain(a);
    await expect(inviteMember(db, s.captain, s.teamId, a)).rejects.toThrow("Bir gün sonra");
    await requestTeam(db, a, s.teamId);
  });
  it("geri çekilen, kaptanı değişen veya kapanan takımın daveti geçmez; dolu takım almaz", async () => {
    const s = await squad(), a = await listed();
    await inviteMember(db, s.captain, s.teamId, a);
    await expect(cancelInvite(db, a, s.teamId, a)).rejects.toThrow("kaptanı");
    await cancelInvite(db, s.captain, s.teamId, a);
    await expect(answerInvite(db, a, s.teamId, true)).rejects.toThrow("artık yok");
    await inviteMember(db, s.captain, s.teamId, a);
    await transferCaptain(db, s.captain, s.teamId, s.ids[1]!);
    expect(await invite(a)).toBeUndefined();
    await inviteMember(db, s.ids[1]!, s.teamId, a);
    const extra = await Promise.all(Array.from({ length: 5 }, () => person()));
    await db.insert(teamMembers).values(extra.map((userId) => ({ teamId: s.teamId, userId })));
    await expect(answerInvite(db, a, s.teamId, true)).rejects.toThrow("dolu");
    await archiveTeam(db, s.ids[1]!, s.teamId);
    expect(await invite(a)).toBeUndefined();
  });
});

describe("kayıt", () => {
  it("kaptan olmayanı, eksik kadroyu, bağsız oyuncuyu ve çift kaydı reddeder", async () => {
    const { id, squads: [first] } = await tournament(1);
    const s = await squad();
    await expect(T.registerTeam(db, member(s.ids[1]!), id, s.teamId, s.ids)).rejects.toThrow("kaptanı");
    await expect(T.registerTeam(db, member(s.captain), id, s.teamId, s.ids.slice(1))).rejects.toThrow("5 ila 7");
    await expect(T.registerTeam(db, member(s.captain), id, s.teamId, [...s.ids.slice(1), first!.ids[1]!])).rejects.toThrow("takımda olmalı");
    await db.insert(teamMembers).values({ teamId: s.teamId, userId: first!.ids[1]! });
    await expect(T.registerTeam(db, member(s.captain), id, s.teamId, [...s.ids.slice(1), first!.ids[1]!])).rejects.toThrow("başka bir takımda");
    // Başarısız kayıt geride yarım kayıt bırakmaz.
    expect(await db.select().from(entries).where(eq(entries.tournamentId, id))).toHaveLength(1);
  });
  it("20 oyuncudan azıyla ve yönetici olmadan başlamaz", async () => {
    const { id, squads } = await tournament(3);
    await expect(T.startTournament(db, admin, id)).rejects.toThrow("en az 4 takım");
    await expect(T.startTournament(db, member(squads[0]!.captain), id)).rejects.toThrow("yönetici");
  });
  it("turnuvadaki oyuncu hesabını silemez; kaptan takımdan ayrılamaz", async () => {
    const { squads: [s] } = await tournament(1);
    await expect(deleteMember(db, s!.ids[1]!)).rejects.toThrow("kadrosundasın");
    await expect(removeMember(db, s!.captain, s!.teamId, s!.captain)).rejects.toThrow("devret");
    await expect(removeMember(db, s!.ids[2]!, s!.teamId, s!.ids[1]!)).rejects.toThrow("kaptanı");
  });
});

describe("turnuvayı düzenleme", () => {
  const edit = { name: "", description: "Yeni açıklama", bestOf: 1, finalBestOf: 5, maxTeams: 12, startsAt: new Date() };
  const row = async (id: string) => (await db.select().from(tournaments).where(eq(tournaments.id, id)))[0]!;
  const playRound = async (id: string, round: number) => { for (const m of (await games(id)).filter((x) => x.round === round && x.status === "ready")) await T.resolveMatch(db, admin, m.id, Math.ceil(m.bestOf / 2), 0); };
  it("sınır kayıtlı takımın altına inmez, yönetici takım ekleyince gerekirse artar", async () => {
    const { id } = await tournament(5, 5), s = await squad(), name = `Kupa ${++n}`;
    await expect(T.updateTournament(db, member(s.captain), id, { ...edit, name })).rejects.toThrow("yönetici");
    await expect(T.updateTournament(db, admin, id, { ...edit, name, maxTeams: 4 })).rejects.toThrow("5 takım kayıtlı");
    await expect(T.registerTeam(db, member(s.captain), id, s.teamId, s.ids)).rejects.toThrow("Kontenjan");
    await expect(T.addTeam(db, member(s.captain), id, s.teamId)).rejects.toThrow("yönetici");
    await T.addTeam(db, admin, id, s.teamId);
    expect((await row(id)).maxTeams).toBe(6);
    await expect(T.addTeam(db, admin, id, s.teamId)).rejects.toThrow("hesabı bağlı");
    await T.updateTournament(db, admin, id, { ...edit, name });
    expect(await row(id)).toMatchObject({ name, maxTeams: 12, bestOf: 1, finalBestOf: 5 });
    const other = await tournament(0);
    await expect(T.updateTournament(db, admin, other.id, { ...edit, name })).rejects.toThrow("Bu adda");
  });
  it("maç uzunluğu sürerken yalnızca oynanmamış maçlarda değişir, final ayrı olabilir", async () => {
    const { id } = await tournament(4);
    await T.startTournament(db, admin, id);
    const [first] = (await games(id)).filter((m) => m.round === 1);
    await T.resolveMatch(db, admin, first!.id, 2, 0);
    await T.updateTournament(db, admin, id, { ...edit, name: `Kupa ${++n}` });
    const after = await games(id);
    expect(after.find((m) => m.id === first!.id)!.bestOf).toBe(3);
    expect(after.filter((m) => m.round === 1 && m.id !== first!.id).map((m) => m.bestOf)).toEqual([1]);
    expect(after.find((m) => m.round === 2)!.bestOf).toBe(5);
    expect((await row(id)).maxTeams).toBe(8);
  });
  it("kura maç oynanana kadar geri alınır, çekilen listeden düşer", async () => {
    const { id } = await tournament(6);
    await T.startTournament(db, admin, id);
    const open = (await games(id)).find((m) => m.status === "ready")!;
    await T.forfeitTeam(db, admin, open.homeId!);
    await T.reopenRegistration(db, admin, id);
    expect((await row(id)).status).toBe("registration");
    expect(await games(id)).toHaveLength(0);
    const left = await db.select().from(entries).where(eq(entries.tournamentId, id));
    expect(left.map((e) => e.seed)).toEqual([null, null, null, null, null]);
    await T.startTournament(db, admin, id);
    await playRound(id, 1);
    await expect(T.reopenRegistration(db, admin, id)).rejects.toThrow("Oynanmış maç");
  });
  it("çekilen takımın rakibi hükmen geçer, rakip sonradan belli olursa da geçer", async () => {
    const { id, squads } = await tournament(5);
    await T.startTournament(db, admin, id);
    const waiting = (await games(id)).find((m) => m.round === 2 && m.status === "waiting")!, quitter = (waiting.homeId ?? waiting.awayId)!;
    await expect(T.forfeitTeam(db, member(squads[0]!.captain), quitter)).rejects.toThrow("yönetici");
    await T.forfeitTeam(db, admin, quitter);
    expect((await games(id)).find((m) => m.id === waiting.id)!.status).toBe("waiting");
    await playRound(id, 1);
    const done = (await games(id)).find((m) => m.id === waiting.id)!;
    expect(done.status).toBe("confirmed");
    expect(done.homeScore! > done.awayScore! ? done.awayId : done.homeId).toBe(quitter);
    await expect(T.forfeitTeam(db, admin, quitter)).rejects.toThrow("zaten elendi");
    await expect(T.resetMatch(db, admin, done.id)).rejects.toThrow("çekildi");
    await playRound(id, 2);
    const final = (await games(id)).find((m) => m.round === 3)!;
    await T.forfeitTeam(db, admin, final.awayId!);
    await T.finishTournament(db, admin, id);
    expect((await db.select().from(entries).where(eq(entries.id, final.homeId!)))[0]!.placement).toBe(1);
  });
  it("yanlış sonuç sıfırlanır, kazanan sonraki maçtan çıkar", async () => {
    const { id } = await tournament(4);
    await T.startTournament(db, admin, id);
    await playRound(id, 1);
    const [first] = (await games(id)).filter((m) => m.round === 1), final = async () => (await games(id)).find((m) => m.round === 2)!;
    await T.resolveMatch(db, admin, (await final()).id, 2, 0);
    await expect(T.resetMatch(db, admin, first!.id)).rejects.toThrow("sonraki maçın");
    await T.resetMatch(db, admin, (await final()).id);
    await T.resetMatch(db, admin, first!.id);
    expect((await games(id)).find((m) => m.id === first!.id)).toMatchObject({ status: "ready", homeScore: null });
    expect(await final()).toMatchObject({ status: "waiting" });
    expect([(await final()).homeId, (await final()).awayId]).toContain(null);
  });
  it.each([4, 5, 7, 9, 13])("%i takımla baştan sona tamamlanır", async (size) => {
    const { id } = await tournament(size, 32);
    await T.startTournament(db, admin, id);
    for (let round = 1; round <= 4; round++) await playRound(id, round);
    await T.finishTournament(db, admin, id);
    const places = (await db.select().from(entries).where(eq(entries.tournamentId, id))).map((e) => e.placement);
    expect(places.filter((p) => p === 1)).toHaveLength(1);
    expect(places).not.toContain(null);
  });
});

describe("turnuva akışı", () => {
  it("8 takım çeyrek final, yarı final ve final oynar", async () => {
    const { id } = await tournament(8);
    await T.startTournament(db, admin, id);
    expect((await games(id)).map((m) => m.round).sort()).toEqual([1, 1, 1, 1, 2, 2, 3]);
    await expect(T.finishTournament(db, admin, id)).rejects.toThrow("bütün maçlar");
    for (const round of [1, 2, 3]) {
      const now = (await games(id)).filter((m) => m.round === round);
      expect(now.every((m) => m.status === "ready")).toBe(true);
      for (const m of now) await T.resolveMatch(db, admin, m.id, 2, 1);
    }
    const final = (await games(id)).find((m) => m.round === 3)!;
    await T.finishTournament(db, admin, id);
    const done = await db.select().from(entries).where(eq(entries.tournamentId, id));
    expect(done.map((e) => e.placement).sort()).toEqual([1, 2, 3, 3, 5, 5, 5, 5]);
    expect(done.find((e) => e.placement === 1)!.id).toBe(final.homeId);
    expect((await db.select().from(tournaments).where(eq(tournaments.id, id)))[0]!.status).toBe("finished");
  });
  it("sonuç rakip kaptanın onayıyla kesinleşir, itiraz yöneticiye gider", async () => {
    const { id, squads } = await tournament(4);
    await T.startTournament(db, admin, id);
    const list = await db.select().from(entries).where(eq(entries.tournamentId, id));
    const captain = (entryId: string | null) => member(squads.find((s) => s.teamId === list.find((e) => e.id === entryId)!.teamId)!.captain);
    const [m1, m2] = (await games(id)).filter((m) => m.round === 1);
    await expect(T.reportMatch(db, captain(m2!.homeId), m1!.id, 2, 0)).rejects.toThrow("iki takımın");
    await expect(T.reportMatch(db, captain(m1!.homeId), m1!.id, 1, 0)).rejects.toThrow("Skor");
    await T.reportMatch(db, captain(m1!.homeId), m1!.id, 2, 0);
    await expect(T.answerReport(db, captain(m1!.homeId), m1!.id, true)).rejects.toThrow("rakip");
    await T.answerReport(db, captain(m1!.awayId), m1!.id, true);
    await T.reportMatch(db, captain(m2!.homeId), m2!.id, 2, 1);
    await T.answerReport(db, captain(m2!.awayId), m2!.id, false);
    await T.resolveMatch(db, admin, m2!.id, 0, 2);
    const final = (await games(id)).find((m) => m.round === 2)!;
    expect(final.status).toBe("ready");
    expect([final.homeId, final.awayId].sort()).toEqual([m1!.homeId, m2!.awayId].sort());
    await T.reportMatch(db, captain(final.homeId), final.id, 2, 0);
    await expect(T.resolveMatch(db, admin, m1!.id, 0, 2)).rejects.toThrow("Sonraki maçın");
  });
  it("aynı anda tek maç canlıdır, yorumcu açar, sonuç kesinleşince kapanır", async () => {
    const { id, squads } = await tournament(4), caster = await person(false);
    await T.startTournament(db, admin, id);
    const [a, b] = await games(id), live = async () => (await games(id)).filter((m) => m.live).map((m) => m.id);
    await expect(T.setLive(db, member(caster), a!.id, true)).rejects.toThrow("yorumcu");
    await expect(T.setBroadcast(db, member(caster), id, "keremduz", caster)).rejects.toThrow("yönetici");
    await expect(T.setBroadcast(db, admin, id, "https://kotu.site/keremduz", null)).rejects.toThrow("kick.com/kanal");
    await T.setBroadcast(db, admin, id, "https://kick.com/KeremDuz", caster);
    expect((await db.select().from(tournaments).where(eq(tournaments.id, id)))[0]).toMatchObject({ kickChannel: "keremduz", casterId: caster });
    await T.setLive(db, member(caster), a!.id, true);
    await T.setLive(db, member(caster), b!.id, true);
    expect(await live()).toEqual([b!.id]);
    await expect(T.setLive(db, member(squads[0]!.captain), b!.id, false)).rejects.toThrow("yorumcu");
    await T.resolveMatch(db, admin, b!.id, 2, 0);
    expect(await live()).toEqual([]);
    await expect(T.setLive(db, admin, b!.id, true)).rejects.toThrow("alınamaz");
    await T.setLive(db, admin, a!.id, true);
    await T.setBroadcast(db, admin, id, "", null);
    expect(await live()).toEqual([]);
    await expect(T.setLive(db, admin, a!.id, true)).rejects.toThrow("Kick kanalını");
  });
  it("6 takımlı elemede bay geçenlerle tamamlanır", async () => {
    const { id } = await tournament(6, 16);
    await T.startTournament(db, admin, id);
    for (const round of [1, 2, 3]) for (const m of (await games(id)).filter((x) => x.round === round && x.status === "ready")) await T.resolveMatch(db, admin, m.id, 2, 0);
    await T.finishTournament(db, admin, id);
    expect((await db.select().from(entries).where(eq(entries.tournamentId, id))).map((e) => e.placement).sort()).toEqual([1, 2, 3, 3, 5, 5]);
  });
});

it("vitrin yalnızca var olan kostümü kabul eder, profil kaydı onu bozmaz, kapatılabilir", async () => {
  const a = await person(), skins = [{ num: 0 }, { num: 8 }];
  const read = async () => (await db.select().from(profiles).where(eq(profiles.userId, a)))[0];
  await saveShowcase(db, a, 33, 8, skins);
  await expect(saveShowcase(db, a, 33, 9, skins)).rejects.toThrow("bulunamadı");
  await expect(saveShowcase(db, a, 33, NaN, skins)).rejects.toThrow("bulunamadı");
  await saveProfile(db, a, { primaryRole: "jungle", secondaryRole: "fill", bio: "", visible: true, lookingForTeam: false });
  expect(await read()).toMatchObject({ showcaseChampion: 33, showcaseSkin: 8, primaryRole: "jungle" });
  await saveShowcase(db, a, null, 0, []);
  expect(await read()).toMatchObject({ showcaseChampion: null, showcaseSkin: 0, primaryRole: "jungle" });
});

it("deneme sınırı pencere dolunca sıfırlanır", async () => {
  await limit(db, "k", 2, 300);
  await limit(db, "k", 2, 300);
  await expect(limit(db, "k", 2, 300)).rejects.toThrow("Çok fazla");
  await new Promise((r) => setTimeout(r, 350));
  await limit(db, "k", 2, 300);
});

it("örnek veri geçerli aralıkta kalır", async () => {
  for (let i = 0; i < 200; i++) {
    const { solo } = await fakeClient().snapshot(`demo|oyuncu${i}|TR1`);
    expect(solo!.lp).toBeGreaterThanOrEqual(0);
    expect(solo!.tier && solo!.division && solo!.wins > 0 && solo!.losses > 0).toBeTruthy();
  }
});
