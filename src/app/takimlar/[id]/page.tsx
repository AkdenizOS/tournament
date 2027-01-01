import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requestTeam, setTeamRole, teamAction } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { NAV_ICONS } from "@/components/icons";
import { RoleSlots } from "@/components/role-slots";
import { TeamRequests } from "@/components/team-requests";
import { Empty, PageHead, PlayerCard, mainChampion } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, getTeam, incomingTeamRequests, sentTeamRequests } from "@/db/queries";
import { LANES, lineup } from "@/domain/lineup";
import { ROLES, STATUSES, label } from "@/domain/options";
import { TEAM_SIZE, placeName } from "@/domain/tournament";
import { getUser } from "@/lib/auth";

/** Sayfa ile başlık aynı istekte tek sorguyu paylaşır. */
const load = cache(async (id: string) => getTeam(await getDb(), id));
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id))?.name ?? "Takım" };
}
export default async function Page({ params }: Props) {
  const db = await getDb(), user = await getUser(), team = await load((await params).id);
  if (!team) notFound();
  const captain = !!user && team.captainId === user.id && !team.archived, member = team.members.some((m) => m.id === user?.id);
  const missing = Math.max(0, TEAM_SIZE - team.members.length), seat = <span className="player-in">{NAV_ICONS.shield}<span className="player-body"><strong>Boş yer</strong>{captain && <span>Oyuncu ara</span>}</span></span>;
  const hidden = { teamId: team.id }, lead = team.members.find((m) => m.id === team.captainId), champion = user ? await mainChampion(lead?.riot, lead?.profile) : null;
  const [incoming, sent, me] = await Promise.all([captain ? incomingTeamRequests(db, user.id).then((all) => all.filter((r) => r.teamId === team.id)) : [], user ? sentTeamRequests(db, user.id) : undefined, user ? getPerson(db, user.id) : undefined]);
  const status = sent?.get(team.id);
  // Kadro beşe ulaşınca herkesin tek rolü vardır; kartlar koridor sırasıyla dizilir, kalanlar yedektir.
  const slots = missing ? null : lineup(team.members.map((m) => ({ id: m.id, primary: m.profile?.primaryRole ?? "fill", secondary: m.profile?.secondaryRole ?? "fill", fixed: m.fixed })));
  const laneOf = (id: string) => slots ? LANES.find((l) => slots[l]?.id === id) : undefined, rank = (id: string) => { const l = laneOf(id); return l ? LANES.indexOf(l) : 9; };
  const squad = slots ? [...team.members].sort((a, b) => rank(a.id) - rank(b.id)) : team.members;
  const others = team.members.filter((m) => m.id !== user?.id);
  return <><PageHead title={team.name} art={champion ?? { id: "Garen" }}>{team.archived ? "Bu takım kapatıldı." : `${team.tag}, ${team.members.length} üye${missing ? `, ${missing} kişi eksik` : ""}`}</PageHead><div className="wrap">
    {incoming.length > 0 && <div style={{ marginBottom: 48 }}><TeamRequests items={incoming} /></div>}
    {!team.archived && <section><h2 style={{ marginBottom: slots && member ? 8 : 20 }}>Kadro</h2>{slots && member && <p className="muted" style={{ marginBottom: 20 }}>{captain ? "Rolü değiştirmek için kartın altındaki yuvarlağa dokun. Dolu rolü seçersen iki oyuncu yer değiştirir." : "Kendi rolünü kartının altından değiştirebilirsin."}</p>}{user ? <div className="players">{squad.map((m) => <div key={m.id} className="squad-card"><PlayerCard lane={laneOf(m.id)} name={m.name} riot={m.riot} profile={m.profile && { ...m.profile, lookingForTeam: false }} note={m.id === team.captainId ? "Kaptan" : slots && !laneOf(m.id) ? "Yedek" : undefined} href={m.profile?.visible ? `/oyuncular/${m.id}` : undefined} />{slots && (captain || m.id === user.id ? <RoleSlots value={[laneOf(m.id) ?? "fill"]} action={setTeamRole} hidden={{ teamId: team.id, memberId: m.id }} label={m.id === user.id ? "Takımdaki rolün" : `${m.name} oynasın`} /> : <p className="squad-role">{laneOf(m.id) ? label(ROLES, laneOf(m.id)!) : "Yedek"}</p>)}</div>)}{Array.from({ length: missing }, (_, i) => captain ? <Link key={i} href={`/ilanlar?takim=${team.id}#ilan-ac`} className="player free">{seat}</Link> : <div key={i} className="player free">{seat}</div>)}</div>
      : <Empty title="Kadroyu üyeler görür"><Link href="/giris">Giriş yap</Link>.</Empty>}</section>}
    <div className="section split"><section><h2 style={{ marginBottom: 12 }}>Turnuvalar</h2>{team.history.length ? <ul className="list">{team.history.map((h) => <li key={h.id}><Link href={`/turnuvalar/${h.id}`}>{h.name}</Link><span>{h.placement ? placeName(h.placement) : label(STATUSES, h.status)}</span></li>)}</ul> : <p>Henüz bir turnuvaya girmedi. <Link href="/turnuvalar">Turnuvalar</Link></p>}</section>
      <aside className="stack">{captain && <section className="panel"><h2>Takımı yönet</h2><Link href={`/ilanlar?takim=${team.id}#ilan-ac`} className="button primary">Takımına oyuncu ara</Link>
        {others.length > 0 && <details><summary>Kadroyu düzenle</summary><ActionForm action={teamAction} hidden={hidden} confirm="Bu değişiklik hemen uygulanır. Devam edilsin mi?"><label>Oyuncu<select name="memberId">{others.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label><div className="row"><button className="button" name="do" value="transfer">Kaptan yap</button><button className="button danger" name="do" value="remove">Takımdan çıkar</button></div></ActionForm></details>}
        <ActionForm action={teamAction} hidden={{ ...hidden, do: "archive" }} submit="Takımı kapat" tone="danger" confirm="Takım kalıcı olarak kapatılsın mı?" /></section>}
      {user && !member && !team.archived && <section className="panel"><h2>Takıma katıl</h2>{!me?.riot ? <p>Önce <Link href="/profil">LoL hesabını bağla</Link>.</p>
        : status === "pending" ? <><p>İsteğin kaptanda, onay bekliyor.</p><ActionForm action={requestTeam} hidden={{ ...hidden, do: "cancel" }} submit="İsteği geri çek" tone="plain" /></>
        : status === "declined" ? <p>Kaptan isteğini kabul etmedi.</p>
        : <><p>Kaptan onaylayınca kadroya girersin.</p><ActionForm action={requestTeam} hidden={hidden} submit="Katılma isteği gönder" /></>}</section>}
      {member && !captain && <ActionForm action={teamAction} hidden={{ ...hidden, do: "leave" }} submit="Takımdan ayrıl" tone="danger" confirm="Takımdan ayrılmak istiyor musun?" />}</aside></div></div></>;
}
