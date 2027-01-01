/* eslint-disable @next/next/no-img-element */
import type { playerStats } from "@/db/queries";
import { ROLES, label } from "@/domain/options";
import { kdaText, queueName, summarize } from "@/domain/stats";
import { packPool } from "@/domain/pool";
import { riotAssets, spriteStyle, squareArt, tileArt } from "@/riot/assets";
import { ChampionPool } from "./champion-pool";
import { RoleIcon } from "./icons";

type Stats = Awaited<ReturnType<typeof playerStats>>;
const number = (n: number) => n.toLocaleString("tr-TR");
const one = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
const ago = (date: Date) => {
  const hours = Math.floor((Date.now() - date.getTime()) / 3_600_000), f = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
  return hours < 1 ? "az önce" : hours < 24 ? f.format(-hours, "hour") : f.format(-Math.floor(hours / 24), "day");
};
const grade = (level: number) => level >= 20 ? "mythic" : level >= 10 ? "gold" : level >= 5 ? "silver" : "base";

/** Şampiyon havuzu: iç içe balonlar, altında aynı verinin listesi. */
export async function Masteries({ masteries, places, showcase }: Pick<Stats, "masteries" | "places"> & { showcase: { showcaseChampion: number | null; showcaseSkin: number } | null }) {
  const { version, champions } = await riotAssets();
  const { bubbles, unit } = packPool(masteries);
  if (!bubbles.length) return null;
  const name = (id: number) => champions[id]?.name ?? `Şampiyon ${id}`;
  return <><ChampionPool unit={unit} bubbles={bubbles.map((m) => {
      const c = champions[m.championId];
      return { id: m.championId, name: name(m.championId), art: !c || m.r <= 3.2 ? null : m.r > 7 || (showcase?.showcaseChampion === m.championId && showcase.showcaseSkin) ? tileArt(c.id, showcase?.showcaseChampion === m.championId ? showcase.showcaseSkin : 0) : squareArt(version, c.id), sprite: c && m.r <= 3.2 ? spriteStyle(version, c.sprite) : undefined, level: m.level, points: m.points, grade: grade(m.level), played: ago(m.playedAt), place: places.get(m.championId) ?? null, x: m.x, y: m.y, r: m.r };
    })} />
    <details className="more"><summary>{masteries.length} şampiyonu liste olarak gör</summary><div className="scroll"><table><thead><tr><th>Şampiyon</th><th className="num">Seviye</th><th className="num">Puan</th><th className="num">Son oynadığı</th></tr></thead>
      <tbody>{masteries.map((m, i) => <tr key={m.championId}><td><i>{i + 1}</i>{name(m.championId)}</td><td className="num">{m.level}</td><td className="num">{number(m.points)}</td><td className="num">{ago(m.playedAt)}</td></tr>)}</tbody></table></div></details></>;
}

export async function MatchStats({ matches }: Pick<Stats, "matches">) {
  const s = summarize(matches);
  if (!s) return null;
  const { version, champions } = await riotAssets();
  const face = (id: number) => { const c = champions[id]; return c ? <img src={squareArt(version, c.id)} alt="" width={44} height={44} loading="lazy" /> : <RoleIcon role="fill" />; };
  const title = (id: number) => champions[id]?.name ?? `Şampiyon ${id}`;
  return <>
    <section><h2>Son maçlar</h2><div className="summary">
      <div className="ring" style={{ "--rate": s.rate } as React.CSSProperties} role="img" aria-label={`Yüzde ${s.rate} galibiyet`}><strong>%{s.rate}</strong><span>{s.games} maç</span></div>
      <dl className="figures"><div><dt>Sonuç</dt><dd>{s.wins}G {s.losses}M</dd></div><div><dt>KDA</dt><dd>{kdaText(s.kda)}</dd><small>{one(s.kills)} / {one(s.deaths)} / {one(s.assists)}</small></div><div><dt>Dakikada minyon</dt><dd>{one(s.csPerMinute)}</dd></div>
        {s.roles[0] && <div><dt>En çok</dt><dd className="row"><RoleIcon role={s.roles[0].role} />{label(ROLES, s.roles[0].role)}</dd><small>{s.roles[0].games} maç</small></div>}</dl>
      <ol className="streak" aria-label="Eskiden yeniye sonuçlar">{[...matches].reverse().map((m, i) => <li key={m.matchId} className={m.win ? "win" : undefined} style={{ "--i": i } as React.CSSProperties} title={`${title(m.championId)}: ${m.win ? "galibiyet" : "mağlubiyet"}`}>{m.win ? "G" : "M"}</li>)}</ol></div></section>
    <section><h2>Bu maçlardaki şampiyonları</h2><ul className="list compact">{s.champions.slice(0, 5).map((c) => <li key={c.championId}><div className="face">{face(c.championId)}<div><strong>{title(c.championId)}</strong><span className="muted">{c.games} maç</span></div></div><span>KDA {kdaText(c.kda)}</span><div className="bar" role="img" aria-label={`${c.wins} galibiyet, ${c.losses} mağlubiyet`}><i style={{ width: `${c.rate}%` }} /><span>%{c.rate}</span></div></li>)}</ul></section>
    <section><h2>Maç geçmişi</h2><ul className="history">{matches.slice(0, 10).map((m) => <li key={m.matchId} className={m.win ? "win" : undefined}><div className="face">{face(m.championId)}<div><strong>{m.win ? "Galibiyet" : "Mağlubiyet"}</strong><span className="muted">{queueName(m.queue)}, {ago(m.playedAt)}</span></div></div>
      <span className="score-line">{m.kills} / {m.deaths} / {m.assists}</span><span className="muted">{m.cs} minyon</span><span className="muted">{Math.round(m.seconds / 60)} dk</span></li>)}</ul></section></>;
}
