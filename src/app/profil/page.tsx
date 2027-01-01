/* eslint-disable @next/next/no-img-element */
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { deleteAccount, refreshRiot, saveProfile, signOut, connectRiot, unlinkRiot } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { IconWatch } from "@/components/icon-watch";
import { RoleIcon } from "@/components/icons";
import { PageHead, PlayerCard, mainChampion, when } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson } from "@/db/queries";
import { riotChallenges } from "@/db/schema";
import { ROLES } from "@/domain/options";
import { requireUser } from "@/lib/auth";
import { iconUrl, riotAssets } from "@/riot/assets";
import { getRiotClient } from "@/riot/client";
import { getRso } from "@/riot/rso";

export const metadata: Metadata = { title: "Profilim" };

/** /riot/donus yönlendirmesinin 20 saniyelik sonucu. */
async function riotResult() {
  try { return JSON.parse((await cookies()).get("riot_sonuc")?.value ?? "null") as { ok: boolean; message: string } | null; } catch { return null; }
}
const RolePicker = ({ name, title, value }: { name: string; title: string; value: string }) =>
  <fieldset><legend>{title}</legend><div className="role-pick">{Object.entries(ROLES).map(([key, text]) =>
    <label key={key}><input type="radio" name={name} value={key} defaultChecked={key === value} /><RoleIcon role={key} />{text}</label>)}</div></fieldset>;

function RiotIdForm({ value }: { value?: string }) {
  return <ActionForm action={connectRiot} submit="Bağla" className="form id-form">
    <label>Riot ID<input name="riotId" placeholder="Ad#TR1" defaultValue={value} required autoComplete="off" autoCapitalize="none" spellCheck={false} /></label></ActionForm>;
}

export default async function Page() {
  const user = await requireUser(), db = await getDb(), riotOpen = !!getRiotClient(), rso = !!getRso();
  const [me, [challenge], { version }, result] = await Promise.all([getPerson(db, user.id), db.select().from(riotChallenges).where(eq(riotChallenges.userId, user.id)), riotAssets(), riotResult()]);
  const profile = me?.profile, riot = me?.riot ?? null, champion = await mainChampion(riot, profile);
  const pending = !rso && challenge && challenge.expiresAt > new Date() ? challenge : null;
  const riotId = pending ? `${pending.gameName}#${pending.tagLine}` : "";

  const connect = !riotOpen ? <p>Riot bağlantısı henüz açılmadı.</p>
    : rso ? <><p>Riot&apos;un giriş sayfası açılır. Girişi orada yaparsın, şifreni biz görmeyiz.</p><a href="/riot/baglan" className="button primary">Riot ile bağla</a></>
    : pending ? <>
        <p className="lead-text"><strong>{riotId}</strong> hesabını başka bir üye bağlamış. Hesap seninse LoL&apos;deki profil resmini kısa süreliğine değiştir, hesabı ondan alıp sana bağlayalım.</p>
        <div className="icon-swap">
          <figure><img src={iconUrl(version, pending.currentIconId)} alt="" width={120} height={120} /><figcaption>Şu anki resmin</figcaption></figure>
          <svg viewBox="0 0 48 24" aria-hidden><path d="M2 12h40M32 3l10 9-10 9" fill="none" stroke="currentColor" strokeWidth="3" /></svg>
          <figure className="target"><img src={iconUrl(version, pending.iconId)} alt="" width={120} height={120} /><figcaption>Bunu tak</figcaption></figure></div>
        <ol className="how"><li>Bilgisayarında LoL&apos;ü aç.</li><li>Sağ üstte, adının yanındaki yuvarlak profil resmine tıkla.</li><li>Listeden yukarıda “Bunu tak” yazan resmi seç.</li></ol>
        <IconWatch key={`${pending.puuid}${pending.iconId}`} />
        <div className="row alternatives"><ActionForm action={connectRiot} hidden={{ riotId }} submit="Başka resim ver" tone="plain" className="inline" />
          <details><summary>Yanlış yazdım</summary><RiotIdForm value={riotId} /></details></div>
        <p className="small muted">Bağlandıktan sonra eski resmine dönebilirsin. {when(pending.expiresAt)} saatine kadar geçerli.</p></>
    : <><p className="lead-text">LoL&apos;deki adını ve # işaretinden sonrasını yaz. Kartın ve derecen hemen gelir, şifre istemeyiz.</p><RiotIdForm /></>;
  const notice = result && <p role="status" className={result.ok ? "message" : "message error"}>{result.message}</p>;
  const leave = <details className="leave"><summary>Hesabımı sil</summary><p className="small">Profilin, Riot bilgilerin ve ilanların kalıcı olarak silinir. Geçmiş turnuvalarda takımının sonucu adın olmadan kalır.</p>
    <ActionForm action={deleteAccount} submit="Kalıcı olarak sil" tone="danger"><label>Onaylamak için SİL yaz<input name="confirm" autoComplete="off" required /></label></ActionForm></details>;

  return <><PageHead title={user.name} art={champion ?? { id: "Ryze" }} action={<form action={signOut}><button className="button compact">Çıkış yap</button></form>} />
    {!riot
      ? <div className="wrap"><section className="connect"><h2>{pending ? "Bu hesap başkasında" : "LoL hesabını bağla"}</h2>{notice}{connect}</section>{leave}</div>
      : <div className="wrap profile">
          <aside className="stack">{notice}<Link href={`/oyuncular/${user.id}`} className="button primary">Profilimi gör</Link><Link href="/profil/vitrin" className="button">Şampiyon ve kostüm seç</Link><PlayerCard name={user.name} riot={riot} profile={profile} />
            <div className="row"><ActionForm action={refreshRiot} submit="Bilgileri yenile" tone="plain" className="inline" /><ActionForm action={unlinkRiot} submit="Bağlantıyı kaldır" tone="danger" className="inline" confirm="Riot bağlantın kaldırılsın mı?" /></div>
            <p className="small muted">Son bilgi: {when(riot.refreshedAt)}</p></aside>
          <div><ActionForm action={saveProfile} submit="Kaydet">
            <RolePicker name="primaryRole" title="Ana rolün" value={profile?.primaryRole ?? "fill"} />
            <RolePicker name="secondaryRole" title="İkinci rolün" value={profile?.secondaryRole ?? "fill"} />
            <label>Kendini tanıt<textarea name="bio" maxLength={280} defaultValue={profile?.bio} placeholder="Örn. Akşamları Esnek oynuyorum." /></label>
            <div><label className="check"><input type="checkbox" name="visible" defaultChecked={profile?.visible ?? false} />Oyuncular sayfasında kartım görünsün</label>
              <label className="check"><input type="checkbox" name="lookingForTeam" defaultChecked={profile?.lookingForTeam ?? false} />Takım arıyorum</label></div>
          </ActionForm>
          <div className="profile-more"><details open={!!pending}><summary>Başka LoL hesabı bağla</summary><div className="connect">{connect}</div></details>{leave}</div></div></div>}</>;
}
