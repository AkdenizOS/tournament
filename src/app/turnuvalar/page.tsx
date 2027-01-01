import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, when } from "@/components/ui";
import { getDb } from "@/db";
import { listTournaments } from "@/db/queries";
import { FORMATS, STATUSES, label } from "@/domain/options";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Turnuvalar" };
export default async function Page() {
  const [list, user] = await Promise.all([getDb().then(listTournaments), getUser()]);
  return <><PageHead title="Turnuvalar" art={{ id: "JarvanIV" }} action={user?.role === "admin" && <Link href="/turnuvalar/yeni" className="button primary">Turnuva oluştur</Link>}>5v5, Sihirdar Vadisi, katılım ücretsiz. Takımı kaptanı kaydeder.</PageHead><div className="wrap">
    {list.length ? <ul className="cups">{list.map(({ t, tags }) => { const over = ["finished", "cancelled"].includes(t.status); return <li key={t.id}><Link href={`/turnuvalar/${t.id}`} className="cup">
        <div><h2>{t.name}</h2><p className="muted">{label(FORMATS, t.format)}, {t.season}, {when(t.startsAt)}</p></div>
        <p className="cup-state"><span className={over ? "state" : "state on"}>{label(STATUSES, t.status)}</span><span className="muted">{t.status === "registration" ? `${t.maxTeams - tags.length} yer kaldı` : `${tags.length} takım`}</span></p>
        <ol className="tags" aria-label="Takımlar">{tags.map((tag) => <li key={tag}>{tag}</li>)}{t.status === "registration" && Array.from({ length: t.maxTeams - tags.length }, (_, i) => <li key={i} className="open" aria-label="Boş yer" />)}</ol></Link></li>; })}</ul>
      : <Empty title="Planlanmış turnuva yok">Bu sırada <Link href="/takimlar">takımını kur</Link>, kayıt açılınca hazır olursun.</Empty>}</div></>;
}
