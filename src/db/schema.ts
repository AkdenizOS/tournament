import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

// --- Kimlik (Better Auth tabloları) ---
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("member"),
  /** İlk girişte görünen adını onaylayınca açılır. Kapalıyken üye sayılmaz. */
  approved: boolean("approved").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});
export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);
export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});
export const throttle = pgTable("throttle", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: at("reset_at").notNull(),
});

// --- Oyuncu ---
export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  primaryRole: text("primary_role").notNull().default("fill"),
  secondaryRole: text("secondary_role").notNull().default("fill"),
  bio: text("bio").notNull().default(""),
  visible: boolean("visible").notNull().default(false),
  lookingForTeam: boolean("looking_for_team").notNull().default(false),
  /** Vitrin: kartta ve kapakta görünen şampiyon ve kostüm. Boşsa en çok oynanan şampiyon. */
  showcaseChampion: integer("showcase_champion"),
  showcaseSkin: integer("showcase_skin").notNull().default(0),
});

export type Rank = { tier: string; division: string; lp: number; wins: number; losses: number };
export type Mastery = { championId: number; points: number; level: number; playedAt: number };

export const riotAccounts = pgTable("riot_accounts", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  puuid: text("puuid").notNull().unique(),
  gameName: text("game_name").notNull(),
  tagLine: text("tag_line").notNull(),
  iconId: integer("icon_id").notNull(),
  level: integer("level").notNull(),
  solo: jsonb("solo").$type<Rank>(),
  flex: jsonb("flex").$type<Rank>(),
  /** En çok oynanan üç şampiyon; kartlar için. Tamamı champion_masteries tablosunda. */
  masteries: jsonb("masteries").$type<Mastery[]>().notNull().default([]),
  /** Sahiplik kanıtlandıysa dolu (profil resmi veya Riot girişi). Boşsa üye yalnızca beyan etti. */
  verifiedAt: at("verified_at"),
  refreshedAt: at("refreshed_at").notNull().defaultNow(),
  /** Ustalık ve maçların son çekilme denemesi. */
  statsAt: at("stats_at"),
});
// Aşağıdaki iki tablo Riot bağlantısına bağlı: bağlantı kalkınca silinir.
export const championMasteries = pgTable("champion_masteries", {
  userId: text("user_id").notNull().references(() => riotAccounts.userId, { onDelete: "cascade" }),
  championId: integer("champion_id").notNull(),
  level: integer("level").notNull(),
  points: integer("points").notNull(),
  playedAt: at("played_at").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.championId] }), index().on(t.championId, t.points)]);
export const playedMatches = pgTable("played_matches", {
  userId: text("user_id").notNull().references(() => riotAccounts.userId, { onDelete: "cascade" }),
  matchId: text("match_id").notNull(),
  championId: integer("champion_id").notNull(),
  queue: integer("queue").notNull(),
  win: boolean("win").notNull(),
  kills: integer("kills").notNull(),
  deaths: integer("deaths").notNull(),
  assists: integer("assists").notNull(),
  cs: integer("cs").notNull(),
  role: text("role").notNull(),
  seconds: integer("seconds").notNull(),
  playedAt: at("played_at").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.matchId] }), index().on(t.userId, t.playedAt)]);
export const riotChallenges = pgTable("riot_challenges", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  puuid: text("puuid").notNull(),
  gameName: text("game_name").notNull(),
  tagLine: text("tag_line").notNull(),
  currentIconId: integer("current_icon_id").notNull(),
  iconId: integer("icon_id").notNull(),
  expiresAt: at("expires_at").notNull(),
});

// --- Oyun arkadaşı ilanları ---
export const posts = pgTable("posts", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  mode: text("mode").notNull(),
  /** Doluysa ilan takıma oyuncu arar: kabul edilen kişi kadroya girer. */
  teamId: text("team_id").references(() => teams.id, { onDelete: "cascade" }),
  roles: text("roles").array().notNull(),
  slots: integer("slots").notNull(),
  note: text("note").notNull().default(""),
  closed: boolean("closed").notNull().default(false),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.closed, t.expiresAt)]);
export const postRequests = pgTable("post_requests", {
  id: id(),
  postId: text("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  message: text("message").notNull().default(""),
  status: text("status").$type<"pending" | "accepted" | "declined">().notNull().default("pending"),
  createdAt: createdAt(),
}, (t) => [unique().on(t.postId, t.userId)]);

// --- Takımlar ---
export const teams = pgTable("teams", {
  id: id(),
  name: text("name").notNull().unique(),
  tag: text("tag").notNull().unique(),
  captainId: text("captain_id").references(() => user.id, { onDelete: "set null" }),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
});
export const teamMembers = pgTable("team_members", {
  teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  joinedAt: at("joined_at").notNull().defaultNow(),
  /** Kadro beşe ulaşınca takımda oynadığı tek rol. Boşsa tercihlerinden çıkar. */
  role: text("role"),
}, (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index().on(t.userId)]);
/** Kabul edilen istek silinir, üye team_members'a geçer. */
export const teamRequests = pgTable("team_requests", {
  id: id(),
  teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  status: text("status").$type<"pending" | "declined">().notNull().default("pending"),
  changedAt: at("changed_at").notNull().defaultNow(),
}, (t) => [unique().on(t.teamId, t.userId), index().on(t.userId)]);
/** Kaptanın siteden çağırdığı oyuncular. Kabul edilen davet silinir, üye team_members'a geçer. */
export const teamInvites = pgTable("team_invites", {
  id: id(),
  teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  status: text("status").$type<"pending" | "declined">().notNull().default("pending"),
  changedAt: at("changed_at").notNull().defaultNow(),
}, (t) => [unique().on(t.teamId, t.userId), index().on(t.userId)]);

// --- Turnuvalar ---
export type TournamentStatus = "registration" | "playoff" | "finished" | "cancelled";
export const tournaments = pgTable("tournaments", {
  id: id(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  bestOf: integer("playoff_best_of").notNull().default(3),
  /** Boşsa final de öteki maçlar gibi oynanır. */
  finalBestOf: integer("final_best_of"),
  maxTeams: integer("max_teams").notNull(),
  status: text("status").$type<TournamentStatus>().notNull().default("registration"),
  startsAt: at("starts_at").notNull(),
  /** Maçların yayınlandığı Kick kanalı; boşsa yayın bölümü görünmez. */
  kickChannel: text("kick_channel").notNull().default("keremduz"),
  casterId: text("caster_id").references(() => user.id, { onDelete: "set null" }),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});
export const entries = pgTable("entries", {
  id: id(),
  tournamentId: text("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  teamId: text("team_id").notNull().references(() => teams.id),
  seed: integer("seed"),
  placement: integer("placement"),
  /** Turnuva sürerken çekildi: kalan maçlarını rakibi hükmen kazanır. */
  withdrawn: boolean("withdrawn").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [unique().on(t.tournamentId, t.teamId)]);
export const entryPlayers = pgTable("entry_players", {
  id: id(),
  entryId: text("entry_id").notNull().references(() => entries.id, { onDelete: "cascade" }),
  tournamentId: text("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
}, (t) => [unique().on(t.tournamentId, t.userId), index().on(t.entryId)]);

export type MatchStatus = "waiting" | "ready" | "reported" | "disputed" | "confirmed" | "bye";
export const matches = pgTable("matches", {
  id: id(),
  tournamentId: text("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  round: integer("round").notNull(),
  position: integer("position").notNull(),
  bestOf: integer("best_of").notNull(),
  homeId: text("home_id").references(() => entries.id),
  awayId: text("away_id").references(() => entries.id),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  status: text("status").$type<MatchStatus>().notNull(),
  reportedBy: text("reported_by").references(() => entries.id),
  scheduledAt: at("scheduled_at"),
  lobbyCode: text("lobby_code").notNull().default(""),
  live: boolean("live").notNull().default(false),
}, (t) => [unique().on(t.tournamentId, t.round, t.position)]);
