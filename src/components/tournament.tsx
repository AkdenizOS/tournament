import { matchAction } from "@/actions";
import type { matches } from "@/db/schema";
import { type Row, roundName } from "@/domain/tournament";
import { ActionForm } from "./action-form";
import { inputDate, when } from "./ui";

export type Match = typeof matches.$inferSelect;
export type Entry = { id: string; name: string; captainId: string | null; players?: { userId: string | null }[] };
type Viewer = { id: string; role: string } | null;

const STATE: Record<Match["status"], string> = { waiting: "Takımlar bekleniyor", ready: "Oynanacak", reported: "Rakip onayı bekliyor", disputed: "İtiraz var", confirmed: "Bitti", bye: "Bay" };
export const seriesText = (bestOf: number) => bestOf === 1 ? "tek oyun" : `${bestOf} oyunluk seri`;

function ScoreFields({ match, home, away }: { match: Match; home: string; away: string }) {
  const max = Math.ceil(match.bestOf / 2);
  return <div className="score">
    <label>{home}<input name="home" type="number" inputMode="numeric" min={0} max={max} required defaultValue={match.homeScore ?? ""} /></label>
    <label>{away}<input name="away" type="number" inputMode="numeric" min={0} max={max} required defaultValue={match.awayScore ?? ""} /></label>
  </div>;
}

type CardProps = { entries: Map<string, Entry>; viewer: Viewer; open: boolean; casterId: string | null };

/** Ev sahibi mavi, konuk kırmızı tarafta. */
export function MatchCard({ match, entries, viewer, open, casterId }: CardProps & { match: Match }) {
  const home = match.homeId ? entries.get(match.homeId) : undefined, away = match.awayId ? entries.get(match.awayId) : undefined;
  const side = viewer && (home?.captainId === viewer.id ? home : away?.captainId === viewer.id ? away : undefined);
  const admin = viewer?.role === "admin", done = match.status === "confirmed", shown = match.homeScore !== null && match.status !== "ready";
  const canReport = open && side && home && away && (match.status === "ready" || (match.status === "reported" && match.reportedBy === side.id));
  const canAnswer = open && side && match.status === "reported" && match.reportedBy !== side.id;
  const caster = !!viewer && viewer.id === casterId, plays = !!viewer && [home, away].some((t) => t?.players?.some((p) => p.userId === viewer.id));
  const row = (team: Entry | undefined, color: string, own: number | null, other: number | null) =>
    <div className={`side ${color}${!team ? " tbd" : done && own! < other! ? " lost" : ""}`}><span>{team?.name ?? (match.status === "bye" ? "Bay" : "Belli değil")}</span>{shown && team && <b>{own}</b>}</div>;
  return (
    <article className={`match ${match.status}${match.live ? " live" : ""}`}>
      {match.live && <p className="live-tag">Canlı yayında</p>}
      {row(home, "blue", match.homeScore, match.awayScore)}{row(away, "red", match.awayScore, match.homeScore)}
      <div className="match-foot">
        <p className="meta">{STATE[match.status]}, {match.scheduledAt && !done ? when(match.scheduledAt) : seriesText(match.bestOf)}</p>
        {match.lobbyCode && !done && (side || admin || caster || plays) && <p className="lobby-info">Lobi: <strong>{match.lobbyCode}</strong></p>}
        {open && (admin || caster) && home && away && !done && <ActionForm action={matchAction} hidden={{ matchId: match.id, do: match.live ? "offline" : "live" }} submit={match.live ? "Yayını kapat" : "Yayına al"} tone="plain" className="inline" />}
        {canAnswer && <ActionForm action={matchAction} hidden={{ matchId: match.id }} className="inline">
          <button className="button primary compact" name="do" value="agree">Sonucu onayla</button><button className="button danger compact" name="do" value="dispute">İtiraz et</button></ActionForm>}
        {canReport && <details open={match.status === "ready"}><summary>{match.status === "reported" ? "Sonucu düzelt" : "Sonucu gir"}</summary>
          <ActionForm action={matchAction} hidden={{ matchId: match.id, do: "report" }} submit="Gönder"><ScoreFields match={match} home={home.name} away={away.name} /></ActionForm></details>}
        {admin && open && home && away && <details><summary>Yönetici</summary>
          <ActionForm action={matchAction} hidden={{ matchId: match.id, do: "schedule" }} submit="Maç bilgisini kaydet" tone="plain">
            <label>Saat<input type="datetime-local" name="at" defaultValue={inputDate(match.scheduledAt)} /></label>
            <label>Lobi adı ve şifresi<input name="lobbyCode" maxLength={120} defaultValue={match.lobbyCode} /></label></ActionForm>
          <ActionForm action={matchAction} hidden={{ matchId: match.id, do: "resolve" }} submit="Kesin sonucu yaz" tone="plain" confirm="Bu sonuç kaptan onayı beklemeden kesinleşir. Devam edilsin mi?"><ScoreFields match={match} home={home.name} away={away.name} /></ActionForm></details>}
      </div>
    </article>
  );
}

export function LeagueTable({ rows, entries, qualify = 0 }: { rows: Row[]; entries: Map<string, Entry>; qualify?: number }) {
  return <div className="scroll"><table>
    <thead><tr><th>Takım</th><th className="num"><abbr title="Oynanan">O</abbr></th><th className="num"><abbr title="Galibiyet">G</abbr></th><th className="num"><abbr title="Mağlubiyet">M</abbr></th><th className="num"><abbr title="Oyun averajı">Av</abbr></th><th className="num">Puan</th></tr></thead>
    <tbody>{rows.map((r, i) => { const diff = r.gamesWon - r.gamesLost; return <tr key={r.id} className={i < qualify ? "in" : undefined}>
      <td><i>{i + 1}</i>{entries.get(r.id)?.name}</td><td className="num">{r.played}</td><td className="num">{r.won}</td><td className="num">{r.lost}</td><td className="num">{diff > 0 ? "+" : ""}{diff}</td><td className="num pts">{r.points}</td></tr>; })}</tbody>
  </table></div>;
}

export function Bracket({ matches: list, ...rest }: CardProps & { matches: Match[] }) {
  const total = Math.max(...list.map((m) => m.round));
  return <div className="bracket" tabIndex={0} role="region" aria-label="Eleme ağacı">{Array.from({ length: total }, (_, i) => i + 1).map((round) =>
    <div key={round}><h3>{roundName(total, round)}</h3>{list.filter((m) => m.round === round).map((m) => <div key={m.id} className="node"><MatchCard match={m} {...rest} /></div>)}</div>)}</div>;
}
