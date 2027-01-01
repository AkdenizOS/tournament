import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { registerTeam, tournamentAction, withdrawTeam } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { Broadcast } from "@/components/broadcast";
import { Bracket, LeagueTable, MatchCard } from "@/components/tournament";
import { PageHead, when } from "@/components/ui";
import { getDb } from "@/db";
import { getTeam, getTournament, memberNames, myTeams } from "@/db/queries";
import { FORMATS, STATUSES, label } from "@/domain/options";
import { MAX_ROSTER, MIN_PLAYERS, MIN_TEAMS, PLAYOFF_TEAMS, TEAM_SIZE, standings } from "@/domain/tournament";
import { getUser } from "@/lib/auth";
import { toResults } from "@/services/tournaments";

export const metadata: Metadata = { title: "Turnuva" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const db = await getDb(), user = await getUser(), t = await getTournament(db, (await params).id);
  if (!t) notFound();
  const admin = user?.role === "admin", registering = t.status === "registration", names = new Map(t.entries.map((e) => [e.id, e]));
  const league = t.matches.filter((m) => m.stage === "league"), playoff = t.matches.filter((m) => m.stage === "playoff");
  const registered = new Set(t.entries.map((e) => e.teamId));
  const led = registering && user ? (await myTeams(db, user.id)).filter((x) => x.captainId === user.id && !registered.has(x.id)) : [];
  const candidates = (await Promise.all(led.map((x) => getTeam(db, x.id)))).filter((x) => x !== null);
  const stage = t.status === "league" ? league : playoff, left = stage.filter((m) => !["confirmed", "bye"].includes(m.status)).length;
  const disputed = t.matches.filter((m) => m.status === "disputed").length;
  const ranked = [...t.entries].sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));
  const card = { entries: names, viewer: user, casterId: t.casterId };
  const running = t.status === "league" || t.status === "playoff", live = t.matches.find((m) => m.live), people = admin ? await memberNames(db) : [];
  return <><PageHead title={t.name} art={{ id: "JarvanIV" }}>{t.description || undefined}</PageHead>
    <div className="wrap split"><div>
      {running && t.kickChannel && <section style={{ marginBottom: 56 }}><h2 style={{ marginBottom: 16 }}>Yayın</h2><Broadcast channel={t.kickChannel} caster={t.caster} live={!!live}>
        {live ? <p className="live-teams"><span>{names.get(live.homeId!)?.name}</span><small>karşısında</small><span>{names.get(live.awayId!)?.name}</span></p> : <p>Şu an yayında maç yok.</p>}</Broadcast></section>}
      {t.status === "finished" && <section style={{ marginBottom: 56 }}><h2 style={{ marginBottom: 16 }}>Şampiyon {ranked[0]?.name}</h2><table><thead><tr><th>Takım</th><th className="num">Sezon puanı</th></tr></thead><tbody>{ranked.map((e) => <tr key={e.id}><td><i>{e.placement}</i>{e.name}</td><td className="num pts">{e.points}</td></tr>)}</tbody></table></section>}
      {playoff.length > 0 && <section style={{ marginBottom: 56 }}><h2 style={{ marginBottom: 18 }}>Eleme turları</h2><Bracket matches={playoff} {...card} open={t.status === "playoff"} /></section>}
      {league.length > 0 && <section><h2 style={{ marginBottom: 14 }}>Puan tablosu</h2><LeagueTable rows={standings(t.entries.map((e) => e.id), toResults(league))} entries={names} qualify={t.format === "league_playoff" ? PLAYOFF_TEAMS : 0} />
        {t.format === "league_playoff" && <p className="meta" style={{ marginTop: 10 }}>Turkuaz çizgili ilk {PLAYOFF_TEAMS} takım playoff&apos;a kalır.</p>}
        {[...new Set(league.map((m) => m.round))].map((r) => <div key={r} className="round"><h3>{r}. hafta</h3><div className="matches">{league.filter((m) => m.round === r).map((m) => <MatchCard key={m.id} match={m} {...card} open={t.status === "league"} />)}</div></div>)}</section>}
      {registering && <section><h2 style={{ marginBottom: 12 }}>Kayıtlı takımlar</h2>{t.entries.length ? <ul className="list">{t.entries.map((e) => <li key={e.id}><div><Link href={`/takimlar/${e.teamId}`}><strong>{e.name}</strong></Link>{user && <p className="meta">{e.players.map((p) => p.gameName ? `${p.gameName}#${p.tagLine}` : p.name ?? "Ayrılan oyuncu").join(", ")}</p>}</div>
        {user && (admin || e.captainId === user.id) && <ActionForm action={withdrawTeam} hidden={{ entryId: e.id }} submit="Kaydı sil" tone="danger" className="inline" confirm={`${e.name} turnuvadan çıkarılsın mı?`} />}</li>)}</ul> : <p>Henüz kayıt yok.</p>}</section>}
    </div>
    <aside className={registering ? "stack first" : "stack"}>
      <section><p className={["finished", "cancelled"].includes(t.status) ? "state" : "state on"}>{label(STATUSES, t.status)}</p><dl className="facts" style={{ marginBlock: 12 }}><dt>Biçim</dt><dd>{label(FORMATS, t.format)}</dd><dt>Takım</dt><dd>{t.entries.length}/{t.maxTeams}</dd><dt>Başlangıç</dt><dd>{when(t.startsAt)}</dd><dt>Sezon</dt><dd>{t.season}</dd></dl><p><Link href="/kurallar">Kurallar ve puanlar</Link></p></section>
      {registering && !user && <section className="panel"><p>Takımını kaydetmek için <Link href="/giris">giriş yap</Link>.</p></section>}
      {registering && user && !candidates.length && <section className="panel"><p>{t.entries.some((e) => e.captainId === user.id) ? "Takımın kayıtlı. Kura çekilince fikstür burada görünecek." : <>Kaydı takım kaptanı yapar. <Link href="/takimlar">Takım kur veya katıl</Link>.</>}</p></section>}
      {candidates.map((team) => { const ready = team.members.filter((m) => m.riot); return <section key={team.id} className="panel"><h2>{team.name} takımını kaydet</h2>
        {ready.length < TEAM_SIZE ? <p>Riot hesabını bağlamış en az {TEAM_SIZE} üye gerekli. Şu an {ready.length} kişi hazır. <Link href={`/takimlar/${team.id}`}>Takım sayfası</Link>.</p>
          : <ActionForm action={registerTeam} hidden={{ tournamentId: t.id, teamId: team.id }} submit="Takımı kaydet"><fieldset><legend>Kadro ({TEAM_SIZE}-{MAX_ROSTER} oyuncu)</legend><div className="checks">{ready.map((m, i) => <label key={m.id} className="check"><input type="checkbox" name="roster" value={m.id} defaultChecked={i < TEAM_SIZE} />{m.name}</label>)}</div></fieldset></ActionForm>}</section>; })}
      {admin && !["finished", "cancelled"].includes(t.status) && <section className="panel"><h2>Yönetim</h2>
        {disputed > 0 && <p className="message error">{disputed} maçta itiraz var. Maç kartındaki Yönetici bölümünden karara bağla.</p>}
        {registering ? <><p className="small muted">En az {MIN_TEAMS} takım ve {MIN_PLAYERS} oyuncu gerekli.</p><ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "start" }} submit="Kurayı çek ve başlat" confirm="Kayıt kapanacak ve fikstür oluşacak. Devam edilsin mi?" /></>
          : left ? <p>Bu aşamada {left} maç kaldı.</p> : <ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "advance" }} submit={t.status === "league" && t.format === "league_playoff" ? "Playoff'u başlat" : "Turnuvayı bitir"} confirm="Bu aşamanın sonuçları artık değiştirilemeyecek. Devam edilsin mi?" />}
        <details><summary>Yayın ayarları</summary><ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "broadcast" }} submit="Kaydet" tone="plain">
          <label>Kick kanalı<input name="channel" defaultValue={t.kickChannel} placeholder="kick.com/kanal" /><span className="hint">Boş bırakırsan yayın bölümü görünmez.</span></label>
          <label>Yorumcu<select name="caster" defaultValue={t.casterId ?? ""}><option value="">Seçilmedi</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="hint">Lobi bilgisini görür, maçı yayına alabilir.</span></label></ActionForm></details>
        <ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "cancel" }} submit="Turnuvayı iptal et" tone="danger" confirm="Turnuva geri dönüşsüz iptal edilsin mi?" /></section>}
    </aside></div></>;
}
