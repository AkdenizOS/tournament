import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Prize } from "@/components/ui";
import { getDb } from "@/db";
import { seasonTable, seasons } from "@/db/queries";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sıralama" };
type Line = { id: string; name: string; points: number; best: number; played: number };
const Table = ({ title, rows, href }: { title: string; rows: Line[]; href?: string }) => <section><h2 style={{ marginBottom: 12 }}>{title}</h2><div className="scroll"><table><thead><tr><th>Ad</th><th className="num">Turnuva</th><th className="num">En iyi</th><th className="num">Puan</th></tr></thead>
  <tbody>{rows.map((r) => <tr key={r.id}><td><i>{rows.findIndex((x) => x.points === r.points && x.best === r.best) + 1}</i>{href ? <Link href={`${href}/${r.id}`}>{r.name}</Link> : r.name}</td><td className="num">{r.played}</td><td className="num">{r.best}.</td><td className="num pts">{r.points}</td></tr>)}</tbody></table></div></section>;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const db = await getDb(), all = await seasons(db), q = (await searchParams).sezon, user = await getUser();
  const season = all.find((s) => s === q) ?? all[0], table = season ? await seasonTable(db, season) : null;
  return <><PageHead title="Sıralama" art={{ id: "Yasuo" }}>{season ? `${season} sezonunda biten turnuvalardan toplanan puanlar.` : "Turnuvalardan toplanan sezon puanları."}</PageHead><div className="wrap">
    {all.length > 1 && <form className="filters form"><label>Sezon<select name="sezon" defaultValue={season}>{all.map((s) => <option key={s}>{s}</option>)}</select></label><button className="button">Göster</button></form>}
    {table?.byTeam.length ? <div className="half"><Table title="Takımlar" rows={table.byTeam} href="/takimlar" />
      {user ? <Table title="Oyuncular" rows={table.byPlayer} /> : <section><h2 style={{ marginBottom: 12 }}>Oyuncular</h2><p>Oyuncu sıralamasını görmek için <Link href="/giris">giriş yap</Link>.</p></section>}</div>
      : <div className="stack"><Empty title="Bu sezon biten turnuva yok">İlk turnuva bitince takımlar ve oyuncular burada sıralanır. <Link href="/turnuvalar">Turnuvalara bak</Link>.</Empty><h2 style={{ marginTop: 48 }}>Kazanılacak puanlar</h2><Prize /></div>}</div></>;
}
