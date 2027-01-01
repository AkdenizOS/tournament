/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { RoleIcon } from "@/components/icons";
import { Broadcast, FollowKick } from "@/components/broadcast";
import { Lane as MinionLane } from "@/components/lane";
import { LeagueTable, seriesText } from "@/components/tournament";
import { Empty, Identity, Prize, Wanted, mainChampion, when } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, getTeam, getTournament, listPosts, liveMatch, listTournaments, myTeams } from "@/db/queries";
import { MODES, ROLES, STATUSES, label } from "@/domain/options";
import { KICK_CHANNEL } from "@/domain/kick";
import { LANES, type Lane, lineup } from "@/domain/lineup";
import { standings } from "@/domain/tournament";
import { getUser } from "@/lib/auth";
import { cardArt, mapArt, riotAssets } from "@/riot/assets";
import { toResults } from "@/services/tournaments";

/** Girişsiz ziyaretçinin gördüğü örnek kadro; destek yeri boş. */
const SHOWCASE: Record<Lane, string | null> = { top: "Darius", jungle: "LeeSin", mid: "Ahri", adc: "Jinx", support: null };

export default async function Home() {
  const db = await getDb();
  const [user, list, { version }, live] = await Promise.all([getUser(), listTournaments(db), riotAssets(), liveMatch(db)]);
  const featured = list.find((x) => ["league", "playoff"].includes(x.t.status)) ?? list.find((x) => x.t.status === "registration");
  const [t, posts, me] = await Promise.all([featured ? getTournament(db, featured.t.id) : null, user ? listPosts(db) : [], user ? getPerson(db, user.id) : undefined]);
  const names = new Map(t?.entries.map((e) => [e.id, e])), league = t?.matches.filter((m) => m.stage === "league") ?? [], next = t?.matches.find((m) => m.status === "ready");
  // Bağlı üye: ilk takımının kadrosu, takımı yoksa kendisi ve dört boş yer.
  const mine = me?.riot && user ? (await myTeams(db, user.id))[0] : undefined, team = mine ? await getTeam(db, mine.id) : null;
  const people = team?.members ?? (me?.riot ? [me] : []);
  const ordered = [...people].sort((x, y) => Number(y.id === user?.id) - Number(x.id === user?.id));
  const slots = lineup(ordered.map((p) => ({ ...p, primary: p.profile?.primaryRole ?? "fill", secondary: p.profile?.secondaryRole ?? "fill" })));
  const arts = new Map(await Promise.all(people.map(async (p) => [p.id, await mainChampion(p.riot, p.profile)] as const)));
  const captain = team?.captainId === user?.id, openHref = !user ? "/giris" : !me?.riot ? "/profil" : captain ? "/ilanlar" : "/takimlar";
  const copy = team ? { title: team.name, text: `${team.members.length} kişilik takımın. ${LANES.some((l) => !slots[l]) ? "Boş roller için ilan aç ya da gelen istekleri onayla." : "Kadro tamam, turnuvaya girebilirsin."}` }
    : me?.riot ? { title: "Kadronu kur", text: "Senin yerin hazır, dört rol boş. Bir takıma istek gönder ya da kendi takımını kur." }
    : { title: "Beşinci aranıyor", text: "Akdeniz Üniversitesi'nin LoL oyuncuları burada. Hesabını bağla, rolüne göre takım arkadaşı bul, takımınla 5v5 turnuvaya gir." };
  return <>
    <section className="hero"><img className="hero-map" src={mapArt(version)} alt="" /><div className="wrap">
      <div className="hero-copy"><h1>{copy.title}</h1>
        <div><p>{copy.text}</p><div className="row">{team ? <><Link href={`/takimlar/${team.id}`} className="button primary">Takım sayfası</Link><Link href="/turnuvalar" className="button">Turnuvalar</Link></>
          : me?.riot ? <><Link href="/takimlar" className="button primary">Takım bul</Link><Link href="/ilanlar" className="button">Oyun bul</Link></>
          : <><Link href={user ? "/profil" : "/giris"} className="button primary">{user ? "LoL hesabını bağla" : "Kadroya katıl"}</Link><Link href="/turnuvalar" className="button">Turnuvalar</Link></>}</div></div></div>
      <div className="lineup">{LANES.map((lane) => {
        const p = slots[lane], champion = p && arts.get(p.id), sample = people.length ? null : SHOWCASE[lane];
        if (p) return <div key={lane} className={p.id === user?.id ? "slot you" : "slot"}>{champion ? <img src={cardArt(champion.id, champion.skin)} alt="" width={308} height={560} /> : null}<span className="slot-label"><RoleIcon role={lane} />{p.name}<small>{champion?.name ?? "LoL hesabı bağlı değil"}</small></span></div>;
        if (sample) return <div key={lane} className="slot"><img src={cardArt(sample)} alt="" width={308} height={560} /><span className="slot-label"><RoleIcon role={lane} />{ROLES[lane]}</span></div>;
        return <Link key={lane} href={openHref} className="slot open"><RoleIcon role={lane} /><span className="slot-label">{ROLES[lane]}<span>Boş</span></span></Link>;
      })}</div>
    </div></section>
    <div className="wrap">
      {live && <section className="section" id="canli"><div className="head"><h2>Şu an canlı</h2><Link href={`/turnuvalar/${live.tournamentId}`}>{live.tournament}</Link></div>
        <Broadcast channel={live.channel} caster={live.caster} live><p className="live-teams"><span>{live.home}</span><small>karşısında</small><span>{live.away}</span></p></Broadcast></section>}
      {t && next && <section className="section"><div className="head"><h2>Sıradaki maç</h2><Link href={`/turnuvalar/${t.id}`}>{t.name} fikstürü</Link></div>
        <div className="versus"><div><span>Mavi taraf</span><br /><strong>{names.get(next.homeId!)?.name}</strong></div><b>VS</b><div><span>Kırmızı taraf</span><br /><strong>{names.get(next.awayId!)?.name}</strong></div></div>
        <MinionLane />
        <p className="meta" style={{ marginTop: 10 }}>{next.scheduledAt ? when(next.scheduledAt) : "Saati henüz belli değil"}, {seriesText(next.bestOf)}</p></section>}
      <section className="section half">
        <div><div className="head"><h2>{t ? t.name : "Turnuva"}</h2>{t && <span className="state on">{label(STATUSES, t.status)}</span>}</div>
          {t && league.length > 0 ? <LeagueTable rows={standings(t.entries.map((e) => e.id), toResults(league))} entries={names} />
            : t ? <p>{t.entries.length}/{t.maxTeams} takım kayıtlı, başlangıç {when(t.startsAt)}. <Link href={`/turnuvalar/${t.id}`}>Turnuva sayfası</Link></p>
            : <Empty title="Planlanmış turnuva yok">Kayıt açılınca burada görünür. O zamana kadar <Link href="/takimlar">takımını kur</Link>.</Empty>}</div>
        <div><div className="head"><h2>Oyuncu arayanlar</h2>{user && <Link href="/ilanlar">Bütün ilanlar</Link>}</div>
          {!user ? <Empty title="İlanları üyeler görür">Riot ID&apos;ler topluluk içinde kalsın diye. <Link href="/giris">Giriş yap</Link>.</Empty>
            : posts.length ? <ul className="list">{posts.slice(0, 3).map((p) => <li key={p.post.id}><div><Identity riot={p.riot} name={p.name} /></div><div><span className="lobby-title">{label(MODES, p.post.mode)}</span><Wanted roles={p.post.roles} /></div></li>)}</ul>
            : <Empty title="Açık ilan yok">İlk lobiyi <Link href="/ilanlar">sen kur</Link>.</Empty>}</div>
      </section>
      {!live && <section className="section kick-strip"><div><h2>Maçlar Kick'te</h2><p>Turnuva maçları yorumla birlikte kick.com/{KICK_CHANNEL} kanalında yayınlanacak. Takip edersen yayın başlayınca haberin olur.</p></div><FollowKick channel={KICK_CHANNEL} primary /></section>}
      <section className="section"><div className="head"><h2>Sezon puanı</h2><Link href="/kurallar">Kurallar</Link></div>
        <Prize />
        <p className="muted" style={{ marginTop: 18, maxWidth: "70ch" }}>Takımın bir turnuvayı bitirdiği sıraya göre kadrodaki herkes bu puanı alır. Profilindeki derece Riot&apos;tan gelir, turnuva puanı onu değiştirmez.</p></section>
    </div>
  </>;
}
