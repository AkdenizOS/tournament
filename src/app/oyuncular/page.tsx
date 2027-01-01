/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { saveRoles, setAvailability } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { Chips, FilterSelect } from "@/components/filters";
import { RoleIcon } from "@/components/icons";
import { Pending } from "@/components/motion";
import { RoleSlots } from "@/components/role-slots";
import { PageHead, PlayerCard, Rank, TopChampions, mainChampion } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, listPlayers } from "@/db/queries";
import { LANES } from "@/domain/lineup";
import { ROLES, TIERS } from "@/domain/options";
import { requireUser } from "@/lib/auth";
import { wideArt } from "@/riot/assets";

const Switch = ({ name, on, title, text }: { name: string; on: boolean; title: string; text: string }) =>
  <ActionForm action={setAvailability} hidden={{ field: name, on: on ? "" : "1" }} className="switch-form"><button className="switch" role="switch" aria-checked={on}><span><strong>{title}</strong><small>{text}</small></span><i aria-hidden /></button></ActionForm>;

export const metadata: Metadata = { title: "Oyuncular" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(), db = await getDb(), q = await searchParams;
  const role = LANES.find((l) => l === q.rol), tier = typeof q.derece === "string" && q.derece in TIERS ? q.derece : undefined, team = q.takim === "1";
  const [me, listed] = await Promise.all([getPerson(db, user.id), listPlayers(db, { tier, team })]);
  // Kendi kartın yukarıda durur; sayılar ve liste ötekileri gösterir.
  const others = listed.filter((p) => p.id !== user.id), plays = (r: string) => others.filter((p) => p.profile.primaryRole === r || p.profile.secondaryRole === r);
  const players = role ? plays(role) : others, filtered = !!(role || tier || team), champion = await mainChampion(me?.riot, me?.profile);
  /** Öteki süzgeçleri koruyarak birini değiştirir. */
  const link = (change: { rol?: string; derece?: string; takim?: string }) => {
    const next = new URLSearchParams(Object.entries({ rol: role, derece: tier, takim: team ? "1" : undefined, ...change }).filter((e): e is [string, string] => !!e[1]));
    return next.size ? `/oyuncular?${next}` : "/oyuncular";
  };
  return <><PageHead title="Oyuncular" art={{ id: "Ashe" }}>Aradığın rolün flamasına dokun, takım arkadaşını bul.</PageHead><div className="wrap lobby-page players-page">
    {me?.riot ? <section className="me-card" data-tier={me.riot.solo?.tier.toLowerCase()} aria-label="Senin kartın">{champion && <img src={wideArt(champion.id, champion.skin)} alt="" />}
        <div className="me-who"><h2>{me.name}</h2><p className="riot-id">{me.riot.gameName}<span>#{me.riot.tagLine}</span></p><div className="row"><Rank riot={me.riot} /><TopChampions riot={me.riot} /></div>
          <div className="row"><RoleSlots value={[me.profile?.primaryRole ?? "fill", me.profile?.secondaryRole ?? "fill"]} action={saveRoles} /><Link href={`/oyuncular/${user.id}`} className="button compact">Profilimi gör</Link><Link href="/profil" className="link">Düzenle</Link></div></div>
        <div className="me-state"><Switch name="lookingForTeam" on={!!me.profile?.lookingForTeam} title="Takım arıyorum" text={me.profile?.lookingForTeam ? "Kartın listenin başında." : "Açınca kartın listenin başına geçer."} />
          <Switch name="visible" on={!!me.profile?.visible} title="Kartım görünsün" text={me.profile?.visible ? "Üyeler seni listede görüyor." : "Şu an seni kimse göremiyor."} /></div></section>
      : <div className="empty"><strong>Senin kartın henüz yok</strong><p><Link href="/profil">LoL hesabını bağla</Link>, diğer üyeler seni de burada bulsun.</p></div>}
    <section><nav className="seats role-tabs" aria-label="Role göre süz">{LANES.map((l) => { const n = plays(l).length; return <Link key={l} href={link({ rol: role === l ? undefined : l })} replace scroll={false} className="slot open" aria-current={role === l ? "true" : undefined}>
          <span className="slot-in"><RoleIcon role={l} /><span className="slot-label">{ROLES[l]}<span>{n ? `${n} oyuncu` : "Kimse yok"}</span></span><Pending /></span></Link>; })}</nav>
      <div className="filter-bar"><Chips label="Listeyi daralt" items={[{ href: "/oyuncular", on: !filtered, label: "Herkes" }, { href: link({ takim: team ? undefined : "1" }), on: team, label: "Takım arayanlar" }]} />
        <FilterSelect label="Derece" value={tier ?? ""} options={[{ href: link({ derece: undefined }), value: "", label: "Hepsi" }, ...Object.entries(TIERS).map(([key, name]) => ({ href: link({ derece: key }), value: key, label: name }))]} /></div>
      {players.length ? <div className="players">{players.map((p) => <PlayerCard key={p.id} name={p.name} riot={p.riot} profile={p.profile} href={`/oyuncular/${p.id}`} />)}</div>
        : <p className="muted">{filtered ? <>Aradığın gibi bir oyuncu yok. <Link href="/oyuncular">Herkesi göster</Link></> : "Şimdilik başka oyuncu yok. Siteyi arkadaşlarına gönder, hesabını bağlayan burada görünür."}</p>}</section>
  </div></>;
}
