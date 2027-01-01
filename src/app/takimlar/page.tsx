import type { Metadata } from "next";
import Link from "next/link";
import { requestTeam } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { OpenSeat, Seat } from "@/components/seat";
import { TeamComposer } from "@/components/team-composer";
import { AnswerInvite, TeamInvites } from "@/components/team-invites";
import { TeamRequests } from "@/components/team-requests";
import { PageHead, mainChampion } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, incomingTeamRequests, listTeams, myInvites, myTeams, sentTeamRequests, teamFaces } from "@/db/queries";
import { LANES, lineup } from "@/domain/lineup";
import { TEAM_SIZE } from "@/domain/tournament";
import { getUser } from "@/lib/auth";
import { cardArt, riotAssets } from "@/riot/assets";

export const metadata: Metadata = { title: "Takımlar" };
export default async function Page() {
  const db = await getDb(), user = await getUser();
  const [all, mine, incoming, invites, sent, me, faces, { champions }] = await Promise.all([listTeams(db), user ? myTeams(db, user.id) : [], user ? incomingTeamRequests(db, user.id) : [], user ? myInvites(db, user.id) : [], user ? sentTeamRequests(db, user.id) : new Map<string, string>(), user ? getPerson(db, user.id) : undefined, user ? teamFaces(db) : undefined, riotAssets()]);
  const own = new Map(mine.map((t) => [t.id, t])), champion = await mainChampion(me?.riot, me?.profile);
  // Yeri olan takımlar önde.
  const others = all.filter((t) => !own.has(t.id)).sort((a, b) => Number(a.members >= TEAM_SIZE) - Number(b.members >= TEAM_SIZE));

  const card = (t: (typeof all)[number]) => {
    const people = faces?.get(t.id) ?? [], slots = lineup(people), placed = new Set(LANES.map((l) => slots[l]?.id)), reserves = people.filter((p) => !placed.has(p.id)), missing = TEAM_SIZE - t.members;
    const lead = own.get(t.id)?.captainId === user?.id && own.has(t.id), status = sent.get(t.id), invited = invites.some((i) => i.teamId === t.id);
    return <li key={t.id} className={own.has(t.id) ? "lobby team mine" : "lobby team"}>
      <header><h3><Link href={`/takimlar/${t.id}`}>{t.name}</Link></h3><p className="muted">{t.tag}</p><p className={missing > 0 ? "state on" : "state"}>{missing > 0 ? `${missing} kişi eksik` : "Kadro tamam"}</p></header>
      <div className="seats five">{LANES.map((l, i) => { const p = slots[l], c = p?.top ? champions[p.top] : undefined;
        // Girişsiz ziyaretçi oyuncuları görmez, yalnızca kaç yerin dolu olduğunu görür.
        return p ? <Seat key={l} name={p.name} art={c ? cardArt(c.id, p.skin) : null} role={l} you={p.id === user?.id} sub={p.captain ? "Kaptan" : undefined} /> : !faces && i < t.members ? <Seat key={l} name="Dolu" art={null} role={l} /> : <OpenSeat key={l} role={l} />; })}</div>
      <footer>{reserves.length > 0 && <p className="muted">Yedek: {reserves.map((p) => p.name).join(", ")}</p>}
        {own.has(t.id) ? <>{lead && <Link href={`/takimlar/${t.id}#davet`} className="button compact">Davet et</Link>}{lead && missing > 0 && <Link href={`/ilanlar?takim=${t.id}#ilan-ac`} className="button primary compact">Oyuncu ara</Link>}<Link href={`/takimlar/${t.id}`} className="button compact">{lead ? "Takımı yönet" : "Takım sayfası"}</Link></>
          : invited ? <AnswerInvite teamId={t.id} />
          : status === "pending" ? <ActionForm action={requestTeam} hidden={{ teamId: t.id, do: "cancel" }} className="inline"><span className="state">Kaptan onayı bekleniyor</span><button className="link">Geri çek</button></ActionForm>
          : status === "declined" ? <span className="state">Kabul edilmedi</span>
          : me?.riot && <ActionForm action={requestTeam} hidden={{ teamId: t.id }} submit="Katılma isteği gönder" tone={missing > 0 ? "primary" : "plain"} className="inline" />}</footer></li>;
  };
  return <><PageHead title="Takımlar" art={{ id: "Garen" }} action={user && others.length > 0 && <a href="#takim-kur" className={mine.length ? "button" : "button primary"}>Takım kur</a>}>Bir takıma istek gönder, kaptanı onaylayınca kadroya gir. Ya da kendi takımını kur.</PageHead><div className="wrap lobby-page">
    {invites.length > 0 && <TeamInvites items={invites} />}
    {incoming.length > 0 && <TeamRequests items={incoming} showTeam />}
    {mine.length > 0 && <section className="own-lobbies"><div className="head"><h2>{mine.length > 1 ? "Takımların" : "Takımın"}</h2></div><ul className="lobby-list">{all.filter((t) => own.has(t.id)).map(card)}</ul></section>}
    <section className={others.length ? "open-lobbies first-up" : "open-lobbies"}><div className="head"><h2>{mine.length ? "Öteki takımlar" : "Bütün takımlar"}</h2></div>
      {user && !me?.riot && others.length > 0 && <p className="note" style={{ marginBottom: 18 }}>İstek göndermek için önce <Link href="/profil">LoL hesabını bağla</Link>.</p>}
      {others.length ? <ul className="lobby-list">{others.map(card)}</ul> : <p className="muted">{mine.length ? "Şimdilik başka takım yok. Turnuva için en az dört takım gerekiyor, arkadaşlarını çağır." : user ? "Henüz takım yok. Yukarıdan ilkini sen kur." : "Henüz takım yok."}</p>}</section>
    <section className="make" id="takim-kur"><div className="head"><h2>{mine.length ? "Yeni takım kur" : "Takımını kur"}</h2></div>
      {user ? <TeamComposer name={user.name} art={champion && cardArt(champion.id, champion.skin)} role={me?.profile?.primaryRole ?? "fill"} /> : <div className="empty"><strong>Önce giriş yap</strong><p>Takım kurmak ve istek göndermek için gerekli. <Link href="/giris">Giriş yap</Link></p></div>}</section>
  </div></>;
}
