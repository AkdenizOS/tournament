/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Countdown } from "@/components/countdown";
import { CupRoad, TeamFlag } from "@/components/cup";
import { NAV_ICONS } from "@/components/icons";
import { Pending } from "@/components/motion";
import { Path, memberPath } from "@/components/path";
import { PageHead, when } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, listTeams, listTournaments, myTeams } from "@/db/queries";
import { STATUSES, label } from "@/domain/options";
import { MIN_TEAMS, TEAM_SIZE } from "@/domain/tournament";
import { getUser } from "@/lib/auth";
import { wideArt } from "@/riot/assets";

export const metadata: Metadata = { title: "Turnuvalar" };
/** Her açık turnuva kendi kapağıyla durur; kapak listedeki sırasına göre değişir. */
const COVERS = ["Azir", "Pantheon", "Sivir", "Kayle"];
const day = (date: Date) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(date);

export default async function Page() {
  const db = await getDb(), user = await getUser();
  const [list, teams, me, mine] = await Promise.all([listTournaments(db), listTeams(db), user ? getPerson(db, user.id) : undefined, user ? myTeams(db, user.id) : []]);
  const active = list.filter(({ t }) => ["registration", "playoff"].includes(t.status)), past = list.filter((x) => !active.includes(x));
  const admin = user?.role === "admin", own = new Set(mine.map((t) => t.id)), led = mine.filter((t) => t.captainId === user?.id);
  const team = teams.find((t) => t.id === mine[0]?.id);
  const steps = active.length ? null : memberPath({ user: !!user, riot: !!me?.riot, team: team && { ...team, captain: mine[0]!.captainId === user?.id }, entered: false });
  // Turnuva yokken: kadrosu tamamlanan takımlar sayılır, en dolu olanlar flamaya çıkar.
  const ready = teams.filter((t) => t.members >= TEAM_SIZE).length, left = Math.max(0, MIN_TEAMS - ready);
  const front = [...teams].sort((a, b) => Math.min(b.members, TEAM_SIZE) - Math.min(a.members, TEAM_SIZE) || Number(own.has(b.id)) - Number(own.has(a.id))).slice(0, Math.max(MIN_TEAMS, Math.min(ready, 8)));
  return <><PageHead title="Turnuvalar" art={{ id: "JarvanIV" }} action={admin && <Link href="/turnuvalar/yeni" className={left && !active.length ? "button" : "button primary"}>Turnuva oluştur</Link>}>5v5, Sihirdar Vadisi, katılım ücretsiz. Takımı kaptanı kaydeder.</PageHead><div className="wrap lobby-page">
    {active.length > 0 && <div className="stack">{active.map(({ t, tags }, i) => { const open = t.status === "registration", free = t.maxTeams - tags.length, mineIn = mine.some((m) => tags.includes(m.tag)); return <Link key={t.id} href={`/turnuvalar/${t.id}`} className="portal cup-portal"><img src={wideArt(COVERS[i % COVERS.length]!)} alt="" /><div>
        <div className="cup-head"><div><span className="state on">{label(STATUSES, t.status)}</span><h2>{t.name}</h2><p>{when(t.startsAt)}. {open ? free > 0 ? `${tags.length ? `${tags.length} takım kayıtlı, ` : ""}${free} takımlık yer var.` : "Bütün yerler doldu." : `${tags.length} takım yarışıyor.`}</p></div>
          {open && <Countdown to={t.startsAt.getTime()} now={new Date().getTime()} />}</div>
        <div className="cup-flags" role="group" aria-label="Takımlar">{tags.map((tag) => <TeamFlag key={tag} tag={tag} on own={mine.some((m) => m.tag === tag)} />)}{open && Array.from({ length: Math.min(free, Math.max(8 - tags.length, 1)) }, (_, n) => <TeamFlag key={n} />)}</div>
        <span className="button primary">{!open ? "Eşleşmelere bak" : mineIn ? "Takımın kayıtlı" : led.length && free > 0 ? "Takımını kaydet" : "Turnuvayı gör"}</span><Pending /></div></Link>; })}</div>}
    {!active.length && <section className="stage"><img src={wideArt("Azir")} alt="" />
      <div className="stage-head"><div><h2>{left ? `${past.length ? "Yeni" : "İlk"} turnuvaya ${left} takım kaldı` : "Takımlar hazır"}</h2><p>{left ? `Beş kişilik ${MIN_TEAMS} takım hazır olunca turnuva başlayabilir.` : admin ? "Yeterli takım var. Tarihi seçip kaydı açabilirsin." : "Yeterli takım var. Kayıt açılınca burada göreceksin."}</p></div><p className="stage-count"><b>{Math.min(ready, MIN_TEAMS)}</b>/{MIN_TEAMS}<span>takım hazır</span></p></div>
      <div className="stage-flags">{front.map((t) => <TeamFlag key={t.id} tag={t.tag} name={t.name} note={t.members >= TEAM_SIZE ? "Kadro tamam" : `${t.members}/${TEAM_SIZE} kişi`} on={t.members >= TEAM_SIZE} own={own.has(t.id)} href={`/takimlar/${t.id}`} />)}
        {Array.from({ length: MIN_TEAMS - front.length }, (_, i) => <Link key={i} href="/takimlar#takim-kur" className="slot open team-flag"><span className="slot-in">{NAV_ICONS.shield}<span className="slot-label">Boş yer<span>{mine.length ? "Takım bekleniyor" : "Takım kur"}</span></span></span></Link>)}</div>
      {steps && <div className="stage-path"><Path steps={steps} /></div>}</section>}
    {!active.length && <section><div className="head"><h2>Kupaya giden yol</h2><Link href="/kurallar">Kurallar</Link></div><CupRoad /><p className="muted road-note">Kura rastgele çekilir, kaybeden elenir. Takım sayısı değişince ağaç da değişir: dört takımla yarı finalden, on altı takımla son 16&apos;dan başlanır.</p></section>}
    {past.length > 0 && <section><div className="head"><h2>Geçmiş turnuvalar</h2></div><ul className="lobby-list">{past.map(({ t, tags, champion }) => <li key={t.id}><Link href={`/turnuvalar/${t.id}`} className={champion ? "lobby past-cup" : "lobby past-cup void"}>{NAV_ICONS.cup}<div><h3>{champion ?? t.name}</h3><p>{champion ? `${t.name} şampiyonu` : "İptal edildi"}</p><p className="muted">{day(t.startsAt)}, {tags.length} takım</p></div><Pending /></Link></li>)}</ul></section>}
  </div></>;
}
