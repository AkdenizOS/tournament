import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { connectRiot, requestTeam } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { GoogleButton } from "@/components/google-button";
import { AnswerInvite } from "@/components/team-invites";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, getTeam, myInvites, sentTeamRequests } from "@/db/queries";
import { TEAM_SIZE } from "@/domain/tournament";
import { getVisitor } from "@/lib/auth";
import { inviteId } from "@/lib/invite";
import { getRiotClient } from "@/riot/client";
import { getRso } from "@/riot/rso";

const load = cache(async (id: string) => inviteId(id) ? getTeam(await getDb(), id) : null);
type Props = { params: Promise<{ id: string }> };
/** WhatsApp önizlemesi bu başlığı ve açıklamayı gösterir. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const team = await load((await params).id);
  return team && !team.archived ? { title: `${team.name} seni çağırıyor`, description: "Bağlantıyı aç, Google ile gir, LoL hesabını bağla ve takıma katılma isteği gönder.", robots: { index: false } } : { title: "Davet" };
}
/** Kaptanın paylaştığı bağlantı. Girişsiz açılır, bu yüzden oyuncu adı göstermez. */
export default async function Page({ params }: Props) {
  const team = await load((await params).id), visitor = await getVisitor();
  if (!team) notFound();
  const db = await getDb(), id = visitor?.approved ? visitor.id : null, missing = TEAM_SIZE - team.members.length;
  const [me, sent, invites] = await Promise.all([id ? getPerson(db, id) : undefined, id ? sentTeamRequests(db, id) : undefined, id ? myInvites(db, id) : []]);
  const status = sent?.get(team.id), page = <Link href={`/takimlar/${team.id}`} className="button primary">Takım sayfasına git</Link>;
  const body = team.archived ? <p>Bu takım kapatıldı. <Link href="/takimlar">Öteki takımlara bak</Link></p>
    : !visitor ? <><p className="lead-text">Katılmak için önce giriş yap. İlk kez geliyorsan da buradan başla.</p><GoogleButton invite={team.id} /><p className="muted">Devam edince <Link href="/gizlilik">gizlilik açıklaması</Link> geçerli olur.</p></>
    : !visitor.approved ? <><p className="lead-text">Sitede görünecek adını seç, sonra buraya dönersin.</p><Link href={`/katil?davet=${team.id}`} className="button primary">Adını seç</Link></>
    : team.members.some((m) => m.id === id) ? <><p className="lead-text">Bu takımdasın.</p>{page}</>
    : !me?.riot ? <><p className="lead-text">Son adım: LoL hesabını bağla. Şifre istemeyiz.</p>
        {getRiotClient() && !getRso() ? <><ActionForm action={connectRiot} submit="Bağla" className="form id-form"><label>Riot ID<input name="riotId" placeholder="Ad#TR1" required autoComplete="off" autoCapitalize="none" spellCheck={false} /></label></ActionForm>
          <p className="muted">Hesabın başka bir üyede görünüyorsa <Link href="/profil">profilinden</Link> geri alabilirsin.</p></> : <Link href="/profil" className="button primary">Profiline git</Link>}</>
    : invites.some((i) => i.teamId === team.id) ? <><p className="lead-text">Kaptan seni takıma çağırdı.</p><AnswerInvite teamId={team.id} /></>
    : status === "pending" ? <><p className="lead-text">İsteğin kaptanda. Onaylayınca kadroya girersin.</p>{page}</>
    : status === "declined" ? <p className="lead-text">Kaptan isteğini kabul etmedi.</p>
    : <><p className="lead-text">İsteğin kaptana gider, onaylayınca kadroya girersin.</p><ActionForm action={requestTeam} hidden={{ teamId: team.id }} submit="Katılma isteği gönder" /></>;
  return <><PageHead title={team.name} art={{ id: "Garen" }}>{team.archived ? "Davet" : `Seni takıma çağırıyorlar. ${missing > 0 ? `${missing} kişi eksik.` : "Kadro tamam, yedek aranıyor."}`}</PageHead>
    <div className="wrap"><div className="narrow stack">{body}</div></div></>;
}
