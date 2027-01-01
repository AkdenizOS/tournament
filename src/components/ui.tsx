/* eslint-disable @next/next/no-img-element -- Riot görselleri Data Dragon'dan doğrudan gelir. */
import Link from "next/link";
import { ViewTransition } from "react";
import type { profiles, riotAccounts } from "@/db/schema";
import { ROLES, label, rankText } from "@/domain/options";
import { cardArt, iconUrl, riotAssets, spriteStyle, wideArt } from "@/riot/assets";
import { RankGem, RoleIcon } from "./icons";
import { Pending } from "./motion";

export type Riot = typeof riotAccounts.$inferSelect;
type Profile = typeof profiles.$inferSelect;

export const when = (date: Date) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(date);
/** datetime-local alanı için Türkiye saati. */
export const inputDate = (date: Date | null) => date ? new Date(date.getTime() + 3 * 3_600_000).toISOString().slice(0, 16) : "";

type Showcase = Pick<Profile, "showcaseChampion" | "showcaseSkin"> | null | undefined;
/** Vitrinde seçtiği şampiyon ve kostüm; seçmediyse en çok oynadığı. */
export async function mainChampion(riot: Riot | null | undefined, profile: Showcase) {
  const chosen = riot ? profile?.showcaseChampion ?? null : null, id = chosen ?? riot?.masteries[0]?.championId;
  const champion = id ? (await riotAssets()).champions[id] : undefined;
  return champion ? { ...champion, skin: chosen === null ? 0 : profile!.showcaseSkin } : null;
}
export const playerRoles = (profile: Profile | null | undefined) => [...new Set([profile?.primaryRole ?? "fill", profile?.secondaryRole ?? "fill"])].filter((r, _, all) => r !== "fill" || all.length === 1);

export const Rank = ({ riot }: { riot: Riot | null }) => {
  const tier = riot?.solo?.tier.toLowerCase();
  return <span className="rank" data-tier={tier}><RankGem tier={tier} />{rankText(riot?.solo)}</span>;
};
export const Roles = ({ roles }: { roles: string[] }) =>
  <span className="roles">{roles.map((r) => <span key={r} role="img" aria-label={label(ROLES, r)} title={label(ROLES, r)}><RoleIcon role={r} /></span>)}</span>;
export const Wanted = ({ roles }: { roles: string[] }) =>
  <div className="wanted">{roles.map((r) => <span key={r}><RoleIcon role={r} />{label(ROLES, r)}</span>)}</div>;

/** Aynı adı taşıyan iki görsel, sayfa değişince birbirine dönüşür: oyuncu kartı profil kapağı olur. */
export const Morph = ({ name, children }: { name?: string; children: React.ReactNode }) =>
  name ? <ViewTransition name={name.replace(/[^\w-]/g, "-")} share="morph" default="none">{children}</ViewTransition> : children;

/** En çok oynadığı üç şampiyonun yüzü. */
export async function TopChampions({ riot }: { riot: Riot }) {
  const { version, champions } = await riotAssets(), top = riot.masteries.slice(0, 3).flatMap((m) => champions[m.championId] ?? []);
  return top.length ? <span className="top-champions" role="img" aria-label={`En çok oynadığı: ${top.map((c) => c.name).join(", ")}`}>{top.map((c) => <i key={c.id} title={c.name} style={spriteStyle(version, c.sprite)} />)}</span> : null;
}
/** Yükleme ekranı kartı: üyenin en çok oynadığı şampiyon, derecesi ve rolleri. */
/** lane: tam kadroda oynadığı tek rol; verilmezse iki tercihi görünür. */
export async function PlayerCard({ name, riot, profile, href, note, lane }: { lane?: string; name: string; riot: Riot | null; profile?: Profile | null; href?: string; note?: string }) {
  const champion = await mainChampion(riot, profile), roles = lane ? [lane] : playerRoles(profile);
  const body = <span className="player-in">
    {champion ? <Morph name={href && `kart${href}`}><img src={cardArt(champion.id, champion.skin)} alt="" width={308} height={560} loading="lazy" /></Morph> : <RoleIcon role={roles[0]!} />}
    {(note || profile?.lookingForTeam) && <span className={note ? "lft lead" : "lft"}>{note ?? "Takım arıyor"}</span>}
    <span className="player-body"><strong>{name}</strong>
      <span className="riot">{riot ? `${riot.gameName}#${riot.tagLine}` : "Riot hesabı bağlı değil"}</span>
      {riot && <Rank riot={riot} />}<span className="player-row"><Roles roles={roles} />{riot && <TopChampions riot={riot} />}</span></span>{href && <Pending />}</span>;
  const props = { className: "player", "data-tilt": "", "data-tier": riot?.solo?.tier.toLowerCase() };
  return href ? <Link {...props} href={href}>{body}</Link> : <div {...props}>{body}</div>;
}
export async function Identity({ riot, name }: { riot: Riot | null; name: string }) {
  const { version } = await riotAssets();
  return <div className="identity">{riot ? <img src={iconUrl(version, riot.iconId)} alt="" width={56} height={56} loading="lazy" /> : <span className="blank"><RoleIcon role="fill" /></span>}
    <div><strong>{name}</strong><span>{riot ? `${riot.gameName}#${riot.tagLine}` : "Riot hesabı bağlı değil"}</span></div></div>;
}
/** Yuvarlak şampiyon yüzü. Şampiyon havuzundaki balonların küçük hali. */
export async function Face({ championId, name, lead }: { championId: number | null | undefined; name: string; lead?: boolean }) {
  const { version, champions } = await riotAssets(), c = championId ? champions[championId] : undefined;
  return <span className={lead ? "face-dot lead" : "face-dot"} role="img" aria-label={name} title={name}>{c ? <i style={spriteStyle(version, c.sprite)} /> : <b aria-hidden>{name.slice(0, 1).toLocaleUpperCase("tr")}</b>}</span>;
}
export function Empty({ title, children, icon }: { title: string; children?: React.ReactNode; icon?: React.ReactNode }) {
  return <div className={icon ? "empty big" : "empty"}>{icon}<strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
/** art: kapaktaki şampiyon (Data Dragon kimliği) ve kostümü. */
export function PageHead({ title, children, action, art }: { title: string; children?: React.ReactNode; action?: React.ReactNode; art?: { id: string; skin?: number } }) {
  return <header className={art ? "banner" : "banner plain"}>{art && <img src={wideArt(art.id, art.skin)} alt="" fetchPriority="high" />}
    <div className="wrap"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{action}</div></header>;
}
export function Options({ map }: { map: Record<string, string> }) {
  return Object.entries(map).map(([value, name]) => <option key={value} value={value}>{name}</option>);
}
