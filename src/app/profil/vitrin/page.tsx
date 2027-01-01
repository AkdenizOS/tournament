/* eslint-disable @next/next/no-img-element */
import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { saveShowcase } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { ChampionSearch } from "@/components/champion-search";
import { Empty, PageHead, mainChampion } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson } from "@/db/queries";
import { championMasteries } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { cardArt, championSkins, riotAssets, spriteStyle } from "@/riot/assets";

export const metadata: Metadata = { title: "Vitrin" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(), db = await getDb(), me = await getPerson(db, user.id);
  if (!me?.riot) redirect("/profil");
  const [{ version, champions }, shown, mastered, q] = await Promise.all([riotAssets(), mainChampion(me.riot, me.profile),
    db.select({ id: championMasteries.championId }).from(championMasteries).where(eq(championMasteries.userId, user.id)).orderBy(desc(championMasteries.points)), searchParams]);
  const saved = me.profile?.showcaseChampion ?? null, current = saved ?? me.riot.masteries[0]?.championId;
  const asked = Number(q.sampiyon), id = champions[asked] ? asked : current, champion = id ? champions[id] : undefined;
  const skins = champion ? await championSkins(version, champion).catch(() => null) : null;
  // Önce oynadıkları, ustalık sırasıyla; kalanlar alfabetik.
  const order = new Map(mastered.map((m, i) => [String(m.id), i]));
  const list = Object.entries(champions).sort(([a, x], [b, y]) => (order.get(a) ?? 999) - (order.get(b) ?? 999) || x.name.localeCompare(y.name, "tr"));
  return <><PageHead title="Vitrin" art={shown ?? { id: "Ryze" }} action={<Link href={`/oyuncular/${user.id}`} className="button compact">Profilimi gör</Link>}>Kartında, kapağında ve takım kadrosunda görünecek şampiyonu ve kostümü seç.</PageHead>
    <div className="wrap showcase"><section><h2>Şampiyon</h2>
        <ChampionSearch items={list.map(([key, c]) => ({ id: key, name: c.name, style: spriteStyle(version, c.sprite) }))} selected={String(id ?? "")} /></section>
      <section>{!champion ? <Empty title="Şampiyon listesi yüklenemedi">Biraz sonra sayfayı yenile.</Empty> : <>
        <div className="head"><h2>{champion.name} kostümleri</h2>{saved !== null && <ActionForm action={saveShowcase} hidden={{ clear: "1" }} submit="En çok oynadığıma dön" tone="plain" className="inline" />}</div>
        {!skins ? <Empty title="Kostümler yüklenemedi">Riot sunucusu yanıt vermedi. Sayfayı yenile.</Empty>
          : <ActionForm action={saveShowcase} hidden={{ champion: String(id) }} className="skins-form"><div className="skins">{skins.map((s) => { const on = saved === id && me.profile?.showcaseSkin === s.num; return <button key={s.num} name="skin" value={s.num} aria-pressed={on} className="skin">
              <img src={cardArt(champion.id, s.num)} alt="" width={308} height={560} loading="lazy" /><span>{s.name}{on && <b>Vitrinde</b>}</span></button>; })}</div></ActionForm>}
        <p className="small muted">Riot, hangi kostümlere sahip olduğunu paylaşmıyor. Bu yüzden bütün kostümler listede, seçim senin beyanın.</p></>}</section></div></>;
}
