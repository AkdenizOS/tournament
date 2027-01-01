/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { RoleIcon } from "@/components/icons";
import { Broadcast, FollowKick } from "@/components/broadcast";
import { Countdown } from "@/components/countdown";
import { Lane as MinionLane } from "@/components/lane";
import { Pending } from "@/components/motion";
import { Path, memberPath } from "@/components/path";
import { Bracket, seriesText } from "@/components/tournament";
import { Identity, Wanted, mainChampion, when } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, getTeam, getTournament, listPosts, liveMatch, listTournaments, myTeams } from "@/db/queries";
import { MODES, ROLES, STATUSES, label } from "@/domain/options";
import { KICK_CHANNEL } from "@/domain/kick";
import { LANES, type Lane, lineup } from "@/domain/lineup";
import { getUser } from "@/lib/auth";
import { cardArt, wideArt } from "@/riot/assets";

/** Kadrosu olmayan ziyaretçinin gördüğü şampiyonlar; ortadaki yer onun. */
const SHOWCASE: Record<Lane, string | null> = { top: "Darius", jungle: "LeeSin", mid: null, adc: "Jinx", support: "Thresh" };

export default async function Home() {
  const db = await getDb();
  const [user, list, live] = await Promise.all([getUser(), listTournaments(db), liveMatch(db)]);
  const featured = list.find((x) => x.t.status === "playoff") ?? list.find((x) => x.t.status === "registration");
  const [t, posts, me] = await Promise.all([featured ? getTournament(db, featured.t.id) : null, user ? listPosts(db) : [], user ? getPerson(db, user.id) : undefined]);
  const names = new Map(t?.entries.map((e) => [e.id, e])), running = t?.status === "playoff", next = t?.matches.find((m) => m.status === "ready" && !m.live);
  // Bağlı üye: ilk takımının kadrosu, takımı yoksa kendisi ve dört boş yer.
  const mine = me?.riot && user ? (await myTeams(db, user.id))[0] : undefined, team = mine ? await getTeam(db, mine.id) : null;
  const people = team?.members ?? (me?.riot ? [me] : []);
  const ordered = people.length >= LANES.length ? people : [...people].sort((x, y) => Number(y.id === user?.id) - Number(x.id === user?.id));
  const slots = lineup(ordered.map((p) => ({ ...p, primary: p.profile?.primaryRole ?? "fill", secondary: p.profile?.secondaryRole ?? "fill", fixed: team?.members.find((m) => m.id === p.id)?.fixed })));
  const arts = new Map(await Promise.all(people.map(async (p) => [p.id, await mainChampion(p.riot, p.profile)] as const)));
  const captain = team?.captainId === user?.id, openHref = !user ? "/giris" : !me?.riot ? "/profil" : captain ? `/ilanlar?takim=${team!.id}#ilan-ac` : team ? `/takimlar/${team.id}` : "/takimlar";
  const copy = team ? { title: team.name, text: LANES.some((l) => !slots[l]) ? captain ? "Boş role dokun, takımına oyuncu ara." : "Boş roller var. Kaptanın ilan açınca yeni oyuncular gelir." : "Kadro tamam, turnuvaya girebilirsin." }
    : me?.riot ? { title: "Kadronu kur", text: "Senin yerin hazır, dört rol boş. Bir takıma istek gönder ya da kendi takımını kur." }
    : { title: "Beşinci aranıyor", text: "Akdeniz Üniversitesi'nin LoL oyuncuları burada. Takım arkadaşını bul, 5v5 turnuvaya gir." };
  // LoL lobisindeki gibi: kendi flaman ortada, ötekiler koridor sırasıyla iki yanda.
  const center = LANES.find((l) => user && slots[l]?.id === user.id) ?? "mid", rest = LANES.filter((l) => l !== center);
  const order = [rest[0]!, rest[1]!, center, rest[2]!, rest[3]!];
  const cover = (user && arts.get(user.id)) || [...arts.values()].find(Boolean) || { id: "Ahri", skin: 0 };
  const steps = memberPath({ user: !!user, riot: !!me?.riot, team: team ? { id: team.id, members: team.members.length, captain } : undefined, entered: !!t && t.entries.some((e) => e.teamId === team?.id), cup: t?.id });
  return <>
    <section className="hero"><img className="hero-art" src={wideArt(cover.id, cover.skin)} alt="" fetchPriority="high" /><div className="wrap">
      <div className="hero-copy"><h1>{copy.title}</h1><p>{copy.text}</p>
        <div className="row">{team ? <><Link href={`/takimlar/${team.id}`} className="button primary">Takım sayfası</Link><Link href="/turnuvalar" className="button">Turnuvalar</Link></>
          : me?.riot ? <><Link href="/takimlar" className="button primary">Takım bul</Link><Link href="/ilanlar" className="button">Oyun bul</Link></>
          : <><Link href={user ? "/profil" : "/giris"} className="button primary">{user ? "LoL hesabını bağla" : "Kadroya katıl"}</Link><Link href="/turnuvalar" className="button">Turnuvalar</Link></>}</div></div>
      <div className="lineup">{order.map((lane) => {
        const p = slots[lane], champion = p && arts.get(p.id), sample = people.length ? null : SHOWCASE[lane], you = !people.length && !sample;
        if (p) return <div key={lane} className={p.id === user?.id ? "slot you" : "slot"} data-tilt=""><div className="slot-in">{champion ? <img src={cardArt(champion.id, champion.skin)} alt="" width={308} height={560} /> : null}<span className="slot-label"><RoleIcon role={lane} />{p.name}<small>{champion?.name ?? (p.riot ? ROLES[lane] : "LoL hesabı bağlı değil")}</small></span></div></div>;
        if (sample) return <div key={lane} className="slot" data-tilt=""><div className="slot-in"><img src={cardArt(sample)} alt="" width={308} height={560} /><span className="slot-label"><RoleIcon role={lane} />{ROLES[lane]}</span></div></div>;
        return <Link key={lane} href={openHref} className={you ? "slot open seat" : "slot open"} data-tilt=""><span className="slot-in"><RoleIcon role={you ? "star" : lane} /><span className="slot-label">{you ? "Sen" : ROLES[lane]}<span>{you ? "Yerini al" : "Boş"}</span></span></span></Link>;
      })}</div>
    </div></section>
    <div className="wrap">
      {steps && <section className="path-box" aria-label="Turnuvaya giden yol"><Path steps={steps} /></section>}
      {live && <section className="section" id="canli"><div className="head"><h2>Şu an canlı</h2><Link href={`/turnuvalar/${live.tournamentId}`}>{live.tournament}</Link></div>
        <Broadcast channel={live.channel} caster={live.caster} live><p className="live-teams"><span>{live.home}</span><small>karşısında</small><span>{live.away}</span></p></Broadcast></section>}
      {t && next && <section className="section"><div className="head"><h2>Sıradaki maç</h2><Link href={`/turnuvalar/${t.id}`}>{t.name} sayfası</Link></div>
        <div className="versus"><div><span>Mavi taraf</span><br /><strong>{names.get(next.homeId!)?.name}</strong></div><b>VS</b><div><span>Kırmızı taraf</span><br /><strong>{names.get(next.awayId!)?.name}</strong></div></div>
        <MinionLane />
        <p className="meta" style={{ marginTop: 10 }}>{next.scheduledAt ? when(next.scheduledAt) : "Saati henüz belli değil"}, {seriesText(next.bestOf)}</p></section>}
      {t && running && <section className="section"><div className="head"><h2>{t.name}</h2><Link href={`/turnuvalar/${t.id}`}>Turnuva sayfası</Link></div>
        <Bracket matches={t.matches} entries={names} viewer={null} open={false} casterId={null} /></section>}
      <section className={running ? "section portals one" : "section portals"}>
        {!running && <Link href={t ? `/turnuvalar/${t.id}` : "/turnuvalar"} className="portal"><img src={wideArt("JarvanIV")} alt="" loading="lazy" /><div>
          {t && <span className="state on">{label(STATUSES, t.status)}</span>}<h2>{t ? t.name : "Turnuva"}</h2>
          {t ? <><p>{when(t.startsAt)}. {t.maxTeams - t.entries.length > 0 ? `${t.maxTeams - t.entries.length} takımlık yer kaldı.` : "Bütün yerler doldu."}</p><Countdown to={t.startsAt.getTime()} now={new Date().getTime()} /></>
            : <p>Şu an planlanmış turnuva yok. Kayıt açılınca burada görünür.</p>}<Pending /></div></Link>}
        <Link href={user ? "/ilanlar" : "/giris"} className="portal"><img src={wideArt("TwistedFate")} alt="" loading="lazy" /><div>
          {posts.length > 0 && <span className="state on">{posts.length} açık lobi</span>}<h2>Oyun bul</h2><p>{!user ? "Lobileri üyeler görür. Giriş yap, sana uyan role gir." : posts.length ? "Sana uyan role istek gönder." : "Açık lobi yok. İlk ilanı sen aç, eksik rolünü bul."}</p><Pending /></div></Link>
      </section>
      {posts.length > 0 && <section className="section"><div className="head"><h2>Oyuncu arayanlar</h2><Link href="/ilanlar">Bütün ilanlar</Link></div>
        <ul className="list">{posts.slice(0, 3).map((p) => <li key={p.post.id}><div><Identity riot={p.riot} name={p.name} /></div><div><span className="lobby-title">{p.team ? `${p.team.name} takımına` : label(MODES, p.post.mode)}</span><Wanted roles={p.post.roles} /></div></li>)}</ul></section>}
      {!live && <section className="section kick-strip"><div><h2>Maçlar Kick&apos;te</h2><p>Turnuva maçları yorumla birlikte kick.com/{KICK_CHANNEL} kanalında. Takip edersen yayın başlayınca haberin olur.</p></div><FollowKick channel={KICK_CHANNEL} primary /></section>}
    </div>
  </>;
}
