import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { registerTeam, tournamentAction, withdrawTeam } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { Broadcast } from "@/components/broadcast";
import { Countdown } from "@/components/countdown";
import { NAV_ICONS } from "@/components/icons";
import { Bracket } from "@/components/tournament";
import { Empty, PageHead, when } from "@/components/ui";
import { getDb } from "@/db";
import { getTeam, getTournament, memberNames, myTeams } from "@/db/queries";
import { STATUSES, label } from "@/domain/options";
import { MAX_ROSTER, MIN_PLAYERS, MIN_TEAMS, TEAM_SIZE, placeName } from "@/domain/tournament";
import { getUser } from "@/lib/auth";

/** Sayfa ile başlık aynı istekte tek sorguyu paylaşır. */
const load = cache(async (id: string) => getTournament(await getDb(), id));
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id))?.name ?? "Turnuva" };
}
export default async function Page({ params }: Props) {
  const db = await getDb(), user = await getUser(), t = await load((await params).id);
  if (!t) notFound();
  const admin = user?.role === "admin", registering = t.status === "registration", names = new Map(t.entries.map((e) => [e.id, e]));
  const registered = new Set(t.entries.map((e) => e.teamId));
  const led = registering && user ? (await myTeams(db, user.id)).filter((x) => x.captainId === user.id && !registered.has(x.id)) : [];
  const candidates = (await Promise.all(led.map((x) => getTeam(db, x.id)))).filter((x) => x !== null);
  const left = t.matches.filter((m) => !["confirmed", "bye"].includes(m.status)).length;
  const disputed = t.matches.filter((m) => m.status === "disputed").length;
  const ranked = [...t.entries].sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));
  const card = { entries: names, viewer: user, casterId: t.casterId };
  const running = t.status === "playoff", live = t.matches.find((m) => m.live), people = admin ? await memberNames(db) : [];
  return <><PageHead title={t.name} art={{ id: "JarvanIV" }} action={registering && <Countdown to={t.startsAt.getTime()} now={new Date().getTime()} />}>{t.description || undefined}</PageHead>
    <div className="wrap"><dl className="strip"><div><dt>Durum</dt><dd className={["finished", "cancelled"].includes(t.status) ? undefined : "on"}>{label(STATUSES, t.status)}</dd></div><div><dt>Başlangıç</dt><dd>{when(t.startsAt)}</dd></div><div><dt>Takım</dt><dd>{t.entries.length}/{t.maxTeams}</dd></div><div><dt>Maçlar</dt><dd>{t.bestOf === 1 ? "Tek oyun" : `${t.bestOf} oyunluk seri`}</dd></div></dl></div>
    <div className="wrap split"><div>
      {running && t.kickChannel && <section style={{ marginBottom: 56 }}><h2 style={{ marginBottom: 16 }}>Yayın</h2><Broadcast channel={t.kickChannel} caster={t.caster} live={!!live}>
        {live ? <p className="live-teams"><span>{names.get(live.homeId!)?.name}</span><small>karşısında</small><span>{names.get(live.awayId!)?.name}</span></p> : <p>Şu an yayında maç yok.</p>}</Broadcast></section>}
      {t.status === "finished" && <section className="champion"><p>Şampiyon</p><strong>{ranked[0]?.name}</strong></section>}
      {t.matches.length > 0 && <section style={{ marginBottom: 56 }}><div className="head"><h2>Eşleşmeler</h2></div><Bracket matches={t.matches} {...card} open={running} /></section>}
      {t.status === "finished" && <section><h2 style={{ marginBottom: 12 }}>Dereceler</h2><ul className="list">{ranked.map((e) => <li key={e.id}><Link href={`/takimlar/${e.teamId}`}>{e.name}</Link><span>{e.placement && placeName(e.placement)}</span></li>)}</ul></section>}
      {registering && <section><div className="head"><h2>Kayıtlı takımlar</h2></div>{t.entries.length ? <ul className="list seeds">{t.entries.map((e) => <li key={e.id}><div><Link href={`/takimlar/${e.teamId}`}><strong>{e.name}</strong></Link>{user && <p className="meta">{e.players.map((p) => p.gameName ? `${p.gameName}#${p.tagLine}` : p.name ?? "Ayrılan oyuncu").join(", ")}</p>}</div>
        {user && (admin || e.captainId === user.id) && <ActionForm action={withdrawTeam} hidden={{ entryId: e.id }} submit="Kaydı sil" tone="danger" className="inline" confirm={`${e.name} turnuvadan çıkarılsın mı?`} />}</li>)}</ul> : <Empty icon={NAV_ICONS.shield} title="Henüz kayıt yok">İlk takım seninki olsun.</Empty>}</section>}
    </div>
    <aside className={registering ? "stack first" : "stack"}>
            {registering && !user && <section className="panel"><p>Takımını kaydetmek için <Link href="/giris">giriş yap</Link>.</p></section>}
      {registering && user && !candidates.length && <section className="panel"><p>{t.entries.some((e) => e.captainId === user.id) ? "Takımın kayıtlı. Kura çekilince eşleşmeler burada görünecek." : <>Kaydı takım kaptanı yapar. <Link href="/takimlar">Takım kur veya katıl</Link>.</>}</p></section>}
      {candidates.map((team) => { const ready = team.members.filter((m) => m.riot); return <section key={team.id} className="panel"><h2>{team.name} takımını kaydet</h2>
        {ready.length < TEAM_SIZE ? <p>Riot hesabını bağlamış en az {TEAM_SIZE} üye gerekli. Şu an {ready.length} kişi hazır. <Link href={`/takimlar/${team.id}`}>Takım sayfası</Link>.</p>
          : <ActionForm action={registerTeam} hidden={{ tournamentId: t.id, teamId: team.id }} submit="Takımı kaydet"><fieldset><legend>Kadro ({TEAM_SIZE}-{MAX_ROSTER} oyuncu)</legend><div className="checks">{ready.map((m, i) => <label key={m.id} className="check"><input type="checkbox" name="roster" value={m.id} defaultChecked={i < TEAM_SIZE} />{m.name}</label>)}</div></fieldset></ActionForm>}</section>; })}
      {admin && !["finished", "cancelled"].includes(t.status) && <section className="panel"><h2>Yönetim</h2>
        {disputed > 0 && <p className="message error">{disputed} maçta itiraz var. Maç kartındaki Yönetici bölümünden karara bağla.</p>}
        {registering ? <><p className="small muted">En az {MIN_TEAMS} takım ve {MIN_PLAYERS} oyuncu gerekli.</p><ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "start" }} submit="Kurayı çek ve başlat" confirm="Kayıt kapanacak ve eşleşmeler oluşacak. Devam edilsin mi?" /></>
          : left ? <p>{left} maç kaldı.</p> : <ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "finish" }} submit="Turnuvayı bitir" confirm="Sonuçlar artık değiştirilemeyecek. Devam edilsin mi?" />}
        <details><summary>Yayın ayarları</summary><ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "broadcast" }} submit="Kaydet" tone="plain">
          <label>Kick kanalı<input name="channel" defaultValue={t.kickChannel} placeholder="kick.com/kanal" /><span className="hint">Boş bırakırsan yayın bölümü görünmez.</span></label>
          <label>Yorumcu<select name="caster" defaultValue={t.casterId ?? ""}><option value="">Seçilmedi</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="hint">Lobi bilgisini görür, maçı yayına alabilir.</span></label></ActionForm></details>
        <ActionForm action={tournamentAction} hidden={{ tournamentId: t.id, do: "cancel" }} submit="Turnuvayı iptal et" tone="danger" confirm="Turnuva geri dönüşsüz iptal edilsin mi?" /></section>}
      <p><Link href="/kurallar">Turnuva kuralları</Link></p>
    </aside></div></>;
}
