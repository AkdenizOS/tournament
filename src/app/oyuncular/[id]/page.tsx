/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Refresher } from "@/components/refresher";
import { Masteries, MatchStats } from "@/components/stats";
import { RankGem } from "@/components/icons";
import { Empty, Morph, Wanted, mainChampion, playerRoles } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, myTeams } from "@/db/queries";
import { rankText } from "@/domain/options";
import { requireUser } from "@/lib/auth";
import { wideArt } from "@/riot/assets";
import { loadStats } from "@/lib/player-stats";

export const metadata: Metadata = { title: "Oyuncu" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireUser(), { id } = await params, db = await getDb();
  const p = await getPerson(db, id);
  if (!p || (!p.profile?.visible && viewer.id !== id)) notFound();
  if (!p.riot && viewer.id === id) redirect("/profil");
  const [teams, champion, stats] = await Promise.all([myTeams(db, id), mainChampion(p.riot, p.profile), loadStats(db, id, p.riot)]);
  const riot = p.riot, { fetching } = stats;
  const queues = riot ? ([["Tek/Çift", riot.solo], ["Esnek", riot.flex]] as const) : [];
  return <><header className="banner summoner"><Morph name={`kart/oyuncular/${id}`}><img src={wideArt(champion?.id ?? "Ryze", champion?.skin)} alt="" fetchPriority="high" /></Morph><div className="wrap">
      <div><h1>{p.name}</h1>{riot && <p className="riot-id">{riot.gameName}<span>#{riot.tagLine}</span></p>}
        <div className="row"><Wanted roles={playerRoles(p.profile)} />{p.profile?.lookingForTeam && <span className="state on">Takım arıyor</span>}</div>{p.profile?.bio && <p>{p.profile.bio}</p>}</div>
      {riot && <dl className="ranks">{queues.map(([name, r]) => { const tier = r?.tier.toLowerCase(); return <div key={name} data-tier={tier}><RankGem tier={tier} /><div><dt>{name}</dt><dd>{rankText(r)}</dd>{r && <small>{r.wins}G {r.losses}M</small>}</div></div>; })}<div className="level"><div><dt>Seviye</dt><dd>{riot.level}</dd></div></div></dl>}
    </div></header>
    {fetching && <Refresher />}
    <div className="wrap">
      {(teams.length > 0 || viewer.id === id) && <p className="row player-links">{teams.map((t) => <Link key={t.id} href={`/takimlar/${t.id}`}>{t.name} takımında</Link>)}{viewer.id === id && <><Link href="/profil/vitrin" className="button compact">Kostümünü seç</Link><Link href="/profil" className="button compact">Profilimi düzenle</Link></>}</p>}
      {!riot ? <Empty title="LoL hesabı bağlı değil">Hesap bağlanınca şampiyonlar ve maçlar burada görünür.</Empty>
        : !stats.masteries.length && !stats.matches.length ? <Empty title={fetching ? "İstatistikler Riot'tan geliyor" : "Henüz istatistik yok"}>{fetching ? "İlk açılışta birkaç saniye sürer, sayfa kendiliğinden yenilenir." : "Riot şu an yanıt vermiyor olabilir. Birkaç dakika sonra tekrar bak."}</Empty>
        : <div className="player-page">{stats.masteries.length > 0 && <section><h2>Şampiyon havuzu</h2><Masteries {...stats} showcase={p.profile} /></section>}<div className="sections"><MatchStats matches={stats.matches} /></div></div>}
    </div></>;
}
