import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Options, PageHead, PlayerCard } from "@/components/ui";
import { getDb } from "@/db";
import { listPlayers } from "@/db/queries";
import { ROLES, TIERS } from "@/domain/options";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Oyuncular" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const q = await searchParams;
  const role = typeof q.rol === "string" && q.rol in ROLES ? q.rol : undefined, tier = typeof q.derece === "string" && q.derece in TIERS ? q.derece : undefined, team = q.takim === "1";
  const players = await listPlayers(await getDb(), { role, tier, team });
  const { fill: _, ...roles } = ROLES;
  return <><PageHead title="Oyuncular" art={{ id: "Ashe" }}>Kartta, oyuncunun en çok ustalık puanı topladığı şampiyon var. İstatistikleri için karta tıkla.</PageHead><div className="wrap">
    <form className="filters form">
      <label>Rol<select name="rol" defaultValue={role ?? ""}><option value="">Hepsi</option><Options map={roles} /></select></label>
      <label>Tek/Çift derecesi<select name="derece" defaultValue={tier ?? ""}><option value="">Hepsi</option><Options map={TIERS} /></select></label>
      <label>Takım<select name="takim" defaultValue={team ? "1" : ""}><option value="">Fark etmez</option><option value="1">Takım arayanlar</option></select></label>
      <button className="button">Filtrele</button></form>
    {players.length ? <div className="players">{players.map((p) => <PlayerCard key={p.id} name={p.name} riot={p.riot} profile={p.profile} href={`/oyuncular/${p.id}`} />)}</div>
      : <Empty title="Bu filtreyle oyuncu yok">{role || tier || team ? <Link href="/oyuncular">Filtreleri temizle</Link> : <><Link href="/profil">Profilinden</Link> Riot hesabını bağla ve kartını görünür yap.</>}</Empty>}
  </div></>;
}
