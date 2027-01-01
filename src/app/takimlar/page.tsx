import type { Metadata } from "next";
import Link from "next/link";
import { createTeam, requestTeam } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { TeamRequests } from "@/components/team-requests";
import { Empty, Face, PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, incomingTeamRequests, listTeams, myTeams, sentTeamRequests, teamFaces } from "@/db/queries";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Takımlar" };
export default async function Page() {
  const db = await getDb(), user = await getUser();
  const [all, mine, incoming, sent, me, faces] = await Promise.all([listTeams(db), user ? myTeams(db, user.id) : [], user ? incomingTeamRequests(db, user.id) : [], user ? sentTeamRequests(db, user.id) : new Map<string, string>(), user ? getPerson(db, user.id) : undefined, user ? teamFaces(db) : undefined]);
  const own = new Set(mine.map((t) => t.id)), sorted = [...all].sort((a, b) => Number(own.has(b.id)) - Number(own.has(a.id)));
  const state = (id: string) => own.has(id) ? <span className="state on">Senin takımın</span>
    : sent.get(id) === "pending" ? <ActionForm action={requestTeam} hidden={{ teamId: id, do: "cancel" }} className="inline"><span className="state">Kaptan onayı bekleniyor</span><button className="link">Geri çek</button></ActionForm>
    : sent.get(id) === "declined" ? <span className="state">Kabul edilmedi</span>
    : me?.riot && <ActionForm action={requestTeam} hidden={{ teamId: id }} submit="Katılma isteği gönder" tone="plain" className="inline" />;
  return <><PageHead title="Takımlar" art={{ id: "Garen" }}>Bir takıma istek gönder, kaptanı onaylayınca kadroya gir. Ya da kendi takımını kur.</PageHead><div className="wrap split">
    <div className="stack">{incoming.length > 0 && <TeamRequests items={incoming} showTeam />}
      {sorted.length ? <ul className="cups">{sorted.map((t) => <li key={t.id} className="team-row"><div><h2><Link href={`/takimlar/${t.id}`}>{t.name}</Link></h2><p className="muted">{t.tag}, {t.members} üye</p></div>
        {faces && <div className="faces">{(faces.get(t.id) ?? []).map((m) => <Face key={m.id} championId={m.top} name={m.captain ? `${m.name} (kaptan)` : m.name} lead={m.captain} />)}{Array.from({ length: Math.max(0, 5 - t.members) }, (_, i) => <span key={i} className="face-dot open" role="img" aria-label="Boş yer" />)}</div>}
        <div className="team-state">{state(t.id)}</div></li>)}</ul> : <Empty title="Henüz takım yok">İlk takımı sen kur.</Empty>}</div>
    {user ? <aside className="stack">{!me?.riot && <p className="note">Takıma istek göndermek için önce <Link href="/profil">LoL hesabını bağla</Link>.</p>}
      <section className="panel"><h2>Takım kur</h2><p className="small">Kaptan sen olursun, gelen istekleri sen onaylarsın.</p><ActionForm action={createTeam} submit="Takımı kur"><label>Takım adı<input name="name" minLength={3} maxLength={28} required /></label><label>Kısaltma<input name="tag" minLength={2} maxLength={5} required /><span className="hint">2-5 harf, örn. AKD</span></label></ActionForm></section></aside>
      : <aside className="panel"><p>Takım kurmak veya istek göndermek için <Link href="/giris">giriş yap</Link>.</p></aside>}</div></>;
}
