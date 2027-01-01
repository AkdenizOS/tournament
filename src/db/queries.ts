import "server-only";
import { and, asc, count, desc, eq, gt, inArray, ne, notInArray, or, sql } from "drizzle-orm";
import { RETRY_MS } from "@/services/teams";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from ".";
import { championMasteries, entries, entryPlayers, matches, playedMatches, postRequests, posts, profiles, riotAccounts, teamInvites, teamMembers, teamRequests, teams, tournaments, user } from "./schema";

/** Profil sayfası: bütün ustalıklar, son 20 maç ve ilk beş şampiyonda topluluk sırası. */
export async function playerStats(db: Db, userId: string) {
  const [masteries, matchRows] = await Promise.all([
    db.select().from(championMasteries).where(eq(championMasteries.userId, userId)).orderBy(desc(championMasteries.points)),
    db.select().from(playedMatches).where(eq(playedMatches.userId, userId)).orderBy(desc(playedMatches.playedAt)).limit(20),
  ]);
  const top = masteries.slice(0, 5);
  const peers = top.length ? await db.select({ championId: championMasteries.championId, points: championMasteries.points }).from(championMasteries)
    .innerJoin(profiles, and(eq(profiles.userId, championMasteries.userId), eq(profiles.visible, true)))
    .where(and(inArray(championMasteries.championId, top.map((m) => m.championId)), ne(championMasteries.userId, userId))) : [];
  const places = new Map(top.map((m) => {
    const others = peers.filter((p) => p.championId === m.championId);
    return [m.championId, others.length >= 2 ? others.filter((p) => p.points > m.points).length + 1 : null] as const;
  }));
  return { masteries, matches: matchRows, places };
}

const person = { id: user.id, name: user.name, riot: riotAccounts, profile: profiles };

export async function getPerson(db: Db, id: string) {
  const [row] = await db.select(person).from(user).leftJoin(riotAccounts, eq(riotAccounts.userId, user.id))
    .leftJoin(profiles, eq(profiles.userId, user.id)).where(eq(user.id, id));
  return row;
}
export async function listPlayers(db: Db, f: { tier?: string; team?: boolean }) {
  return db.select(person).from(user).innerJoin(riotAccounts, eq(riotAccounts.userId, user.id)).innerJoin(profiles, eq(profiles.userId, user.id))
    .where(and(
      eq(profiles.visible, true),
      f.tier ? sql`${riotAccounts.solo}->>'tier' = ${f.tier}` : undefined,
      f.team ? eq(profiles.lookingForTeam, true) : undefined,
    )).orderBy(desc(profiles.lookingForTeam), asc(user.name)).limit(120);
}

export async function listPosts(db: Db) {
  return db.select({ post: posts, name: user.name, riot: riotAccounts, profile: profiles, team: { id: teams.id, name: teams.name }, accepted: sql<number>`(select count(*)::int from post_requests r where r.post_id = ${posts.id} and r.status = 'accepted')` })
    .from(posts).innerJoin(user, eq(user.id, posts.userId)).leftJoin(riotAccounts, eq(riotAccounts.userId, user.id)).leftJoin(profiles, eq(profiles.userId, user.id)).leftJoin(teams, eq(teams.id, posts.teamId))
    .where(and(eq(posts.closed, false), gt(posts.expiresAt, new Date())))
    .orderBy(desc(posts.createdAt)).limit(60);
}
const WEEK = () => new Date(Date.now() - 7 * 86_400_000);
export async function myPosts(db: Db, userId: string) {
  const mine = await db.select({ post: posts, team: { id: teams.id, name: teams.name } }).from(posts).leftJoin(teams, eq(teams.id, posts.teamId)).where(and(eq(posts.userId, userId), gt(posts.createdAt, WEEK()))).orderBy(desc(posts.createdAt));
  const requests = mine.length ? await db.select({ request: postRequests, name: user.name, riot: riotAccounts})
    .from(postRequests).innerJoin(user, eq(user.id, postRequests.userId)).leftJoin(riotAccounts, eq(riotAccounts.userId, user.id))
    .where(inArray(postRequests.postId, mine.map((p) => p.post.id))).orderBy(asc(postRequests.createdAt)) : [];
  return mine.map(({ post, team }) => ({
    post, team, requests: requests.filter((r) => r.request.postId === post.id && r.request.status !== "declined"),
  })).filter((m) => (!m.post.closed && m.post.expiresAt > new Date()) || m.requests.some((r) => r.request.status === "accepted"));
}
export async function myRequests(db: Db, userId: string) {
  return db.select({ request: postRequests, post: posts, name: user.name, riot: riotAccounts, team: { id: teams.id, name: teams.name } }).from(postRequests)
    .innerJoin(posts, eq(posts.id, postRequests.postId)).innerJoin(user, eq(user.id, posts.userId))
    .leftJoin(riotAccounts, eq(riotAccounts.userId, user.id)).leftJoin(teams, eq(teams.id, posts.teamId))
    .where(and(eq(postRequests.userId, userId), gt(postRequests.createdAt, WEEK()))).orderBy(desc(postRequests.createdAt));
}

export async function listTeams(db: Db) {
  return db.select({ id: teams.id, name: teams.name, tag: teams.tag, members: count(teamMembers.userId) }).from(teams)
    .leftJoin(teamMembers, eq(teamMembers.teamId, teams.id)).where(eq(teams.archived, false)).groupBy(teams.id).orderBy(asc(teams.name));
}
/** Takım listesindeki kadrolar, vitrindeki şampiyonla. Sıra getTeam ile aynı: roller her sayfada aynı çıkar. Yalnızca üyelere gösterilir. */
export async function teamFaces(db: Db) {
  const rows = await db.select({ teamId: teamMembers.teamId, id: user.id, name: user.name, captain: sql<boolean>`${teams.captainId} = ${user.id}`, top: sql<number | null>`case when ${riotAccounts.userId} is null then null else coalesce(${profiles.showcaseChampion}, (${riotAccounts.masteries}->0->>'championId')::int) end`,
    skin: sql<number>`case when ${profiles.showcaseChampion} is null then 0 else ${profiles.showcaseSkin} end`, primary: sql<string>`coalesce(${profiles.primaryRole}, 'fill')`, secondary: sql<string>`coalesce(${profiles.secondaryRole}, 'fill')`, fixed: teamMembers.role })
    .from(teamMembers).innerJoin(teams, and(eq(teams.id, teamMembers.teamId), eq(teams.archived, false))).innerJoin(user, eq(user.id, teamMembers.userId))
    .leftJoin(riotAccounts, eq(riotAccounts.userId, user.id)).leftJoin(profiles, eq(profiles.userId, user.id)).orderBy(asc(teamMembers.joinedAt), asc(user.id));
  return Map.groupBy(rows, (r) => r.teamId);
}
export async function myTeams(db: Db, userId: string) {
  return db.select({ id: teams.id, name: teams.name, tag: teams.tag, captainId: teams.captainId }).from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId)).where(and(eq(teamMembers.userId, userId), eq(teams.archived, false))).orderBy(asc(teams.name));
}
/** Kaptanı olduğu takımlara gelen ve yanıt bekleyen istekler. */
export async function incomingTeamRequests(db: Db, captainId: string) {
  return db.select({ id: teamRequests.id, teamId: teams.id, team: teams.name, name: user.name, riot: riotAccounts, profile: profiles }).from(teamRequests)
    .innerJoin(teams, eq(teams.id, teamRequests.teamId)).innerJoin(user, eq(user.id, teamRequests.userId))
    .leftJoin(riotAccounts, eq(riotAccounts.userId, user.id)).leftJoin(profiles, eq(profiles.userId, user.id))
    .where(and(eq(teams.captainId, captainId), eq(teams.archived, false), eq(teamRequests.status, "pending"))).orderBy(asc(teamRequests.changedAt));
}
/** Üyeye gelen ve yanıt bekleyen takım davetleri. */
export async function myInvites(db: Db, userId: string) {
  return db.select({ teamId: teams.id, team: teams.name, tag: teams.tag, captain: user.name }).from(teamInvites)
    .innerJoin(teams, and(eq(teams.id, teamInvites.teamId), eq(teams.archived, false))).leftJoin(user, eq(user.id, teams.captainId))
    .where(and(eq(teamInvites.userId, userId), eq(teamInvites.status, "pending"))).orderBy(asc(teamInvites.changedAt));
}
/** Takımın yanıt bekleyen davetleri; yalnızca kaptana gösterilir. */
export async function sentInvites(db: Db, teamId: string) {
  return db.select({ id: user.id, name: user.name }).from(teamInvites).innerJoin(user, eq(user.id, teamInvites.userId))
    .where(and(eq(teamInvites.teamId, teamId), eq(teamInvites.status, "pending"))).orderBy(asc(teamInvites.changedAt));
}
/** Kaptanın davet edebileceği oyuncular: listede görünen, takımda olmayan, isteği veya yeni daveti bulunmayan. */
export async function invitable(db: Db, teamId: string) {
  const recent = new Date(Date.now() - RETRY_MS);
  return db.select({ id: user.id, name: user.name, gameName: riotAccounts.gameName, tagLine: riotAccounts.tagLine, solo: riotAccounts.solo }).from(user)
    .innerJoin(riotAccounts, eq(riotAccounts.userId, user.id)).innerJoin(profiles, eq(profiles.userId, user.id))
    .where(and(eq(user.approved, true), eq(profiles.visible, true),
      notInArray(user.id, db.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, teamId))),
      notInArray(user.id, db.select({ id: teamRequests.userId }).from(teamRequests).where(and(eq(teamRequests.teamId, teamId), eq(teamRequests.status, "pending")))),
      notInArray(user.id, db.select({ id: teamInvites.userId }).from(teamInvites).where(and(eq(teamInvites.teamId, teamId), or(eq(teamInvites.status, "pending"), gt(teamInvites.changedAt, recent)))))))
    .orderBy(desc(profiles.lookingForTeam), asc(user.name)).limit(500);
}
/** Takımlar sekmesindeki sayı: kaptana gelen istekler ve üyeye gelen davetler. */
export async function countWaiting(db: Db, userId: string) {
  const [requests, invites] = await Promise.all([countTeamRequests(db, userId), myInvites(db, userId)]);
  return requests + invites.length;
}
async function countTeamRequests(db: Db, captainId: string) {
  const [row] = await db.select({ n: count() }).from(teamRequests).innerJoin(teams, eq(teams.id, teamRequests.teamId))
    .where(and(eq(teams.captainId, captainId), eq(teams.archived, false), eq(teamRequests.status, "pending")));
  return row!.n;
}
/** Üyenin gönderdiği istekler: takım kimliği ve durum. Süresi dolan ret görünmez, yeniden istenebilir. */
export async function sentTeamRequests(db: Db, userId: string) {
  const rows = await db.select({ teamId: teamRequests.teamId, status: teamRequests.status }).from(teamRequests)
    .where(and(eq(teamRequests.userId, userId), or(eq(teamRequests.status, "pending"), gt(teamRequests.changedAt, new Date(Date.now() - RETRY_MS)))));
  return new Map(rows.map((r) => [r.teamId, r.status]));
}
export async function getTeam(db: Db, id: string) {
  const [team] = await db.select().from(teams).where(eq(teams.id, id));
  if (!team) return null;
  const [members, history] = await Promise.all([
    db.select({ ...person, fixed: teamMembers.role }).from(teamMembers).innerJoin(user, eq(user.id, teamMembers.userId)).leftJoin(riotAccounts, eq(riotAccounts.userId, user.id))
      .leftJoin(profiles, eq(profiles.userId, user.id)).where(eq(teamMembers.teamId, id)).orderBy(asc(teamMembers.joinedAt), asc(user.id)),
    db.select({ id: tournaments.id, name: tournaments.name, status: tournaments.status, placement: entries.placement })
      .from(entries).innerJoin(tournaments, eq(tournaments.id, entries.tournamentId)).where(eq(entries.teamId, id)).orderBy(desc(tournaments.startsAt)),
  ]);
  return { ...team, members, history };
}

export async function listTournaments(db: Db) {
  return db.select({ t: tournaments, tags: sql<string[]>`coalesce(array_agg(${teams.tag} order by ${entries.createdAt}) filter (where ${teams.id} is not null), '{}')`, champion: sql<string | null>`max(${teams.name}) filter (where ${entries.placement} = 1)` }).from(tournaments)
    .leftJoin(entries, eq(entries.tournamentId, tournaments.id)).leftJoin(teams, eq(teams.id, entries.teamId))
    .groupBy(tournaments.id).orderBy(sql`array_position(array['registration','playoff','finished','cancelled'], ${tournaments.status})`, desc(tournaments.startsAt));
}
export async function getTournament(db: Db, id: string) {
  const [t] = await db.select().from(tournaments).where(eq(tournaments.id, id));
  if (!t) return null;
  const [caster, entryRows, players, matchRows] = await Promise.all([
    t.casterId ? db.select({ name: user.name }).from(user).where(eq(user.id, t.casterId)).then((r) => r[0]?.name ?? null) : null,
    db.select({ id: entries.id, seed: entries.seed, placement: entries.placement, withdrawn: entries.withdrawn, teamId: teams.id, name: teams.name, tag: teams.tag, captainId: teams.captainId })
      .from(entries).innerJoin(teams, eq(teams.id, entries.teamId)).where(eq(entries.tournamentId, id)).orderBy(asc(entries.seed), asc(entries.createdAt)),
    db.select({ entryId: entryPlayers.entryId, userId: user.id, name: user.name, gameName: riotAccounts.gameName, tagLine: riotAccounts.tagLine }).from(entryPlayers)
      .leftJoin(user, eq(user.id, entryPlayers.userId)).leftJoin(riotAccounts, eq(riotAccounts.userId, user.id)).where(eq(entryPlayers.tournamentId, id)),
    db.select().from(matches).where(eq(matches.tournamentId, id)).orderBy(asc(matches.round), asc(matches.position)),
  ]);
  return { ...t, caster, entries: entryRows.map((e) => ({ ...e, players: players.filter((p) => p.entryId === e.id) })), matches: matchRows };
}

/** Şu an yayındaki maç. Oyuncu bilgisi taşımaz, girişsiz de gösterilir. */
export async function liveMatch(db: Db) {
  const home = alias(teams, "home_team"), away = alias(teams, "away_team"), homeEntry = alias(entries, "home_entry"), awayEntry = alias(entries, "away_entry");
  const [row] = await db.select({ tournamentId: tournaments.id, tournament: tournaments.name, channel: tournaments.kickChannel, caster: user.name, home: home.name, away: away.name }).from(matches)
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId)).innerJoin(homeEntry, eq(homeEntry.id, matches.homeId)).innerJoin(awayEntry, eq(awayEntry.id, matches.awayId))
    .innerJoin(home, eq(home.id, homeEntry.teamId)).innerJoin(away, eq(away.id, awayEntry.teamId)).leftJoin(user, eq(user.id, tournaments.casterId))
    .where(and(eq(matches.live, true), eq(tournaments.status, "playoff"), ne(tournaments.kickChannel, ""))).limit(1);
  return row;
}
/** Yorumcu seçimi için; yalnızca yönetici sayfasında kullanılır. */
export async function memberNames(db: Db) {
  return db.select({ id: user.id, name: user.name }).from(user).where(eq(user.approved, true)).orderBy(asc(user.name)).limit(500);
}
