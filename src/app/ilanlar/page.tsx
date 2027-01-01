import type { Metadata } from "next";
import Link from "next/link";
import { answerRequest, closePost, createPost, requestJoin } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { RoleIcon } from "@/components/icons";
import { Empty, Identity, Options, PageHead, Rank, Wanted, when } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, listPosts, myPosts, myRequests } from "@/db/queries";
import { MODES, ROLES, label } from "@/domain/options";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Oyun bul" };
const ANSWERS = { pending: "yanıt bekliyor", accepted: "kabul edildi", declined: "kabul edilmedi" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(), db = await getDb(), q = await searchParams;
  const mode = typeof q.mod === "string" && q.mod in MODES ? q.mod : undefined;
  const [me, posts, mine, sent] = await Promise.all([getPerson(db, user.id), listPosts(db, mode), myPosts(db, user.id), myRequests(db, user.id)]);
  const asked = new Set(sent.map((s) => s.post.id)), others = posts.filter((p) => p.post.userId !== user.id);
  return <><PageHead title="Oyun bul" art={{ id: "TwistedFate" }} action={me?.riot && <a href="#ilan-ac" className="button primary">İlan aç</a>}>Eksik rolünü yaz ya da bir lobiye istek gönder. Kabul edilince oyunda Riot ID ile birbirinizi ekleyin.</PageHead><div className="wrap split">
    <div>
      {mine.length > 0 && <section style={{ marginBottom: 56 }}><h2 style={{ marginBottom: 18 }}>Senin lobilerin</h2>{mine.map(({ post, requests }) => <article key={post.id} className="panel" style={{ marginTop: 14 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><h3>{label(MODES, post.mode)}, {post.slots} kişi</h3>{!post.closed && <ActionForm action={closePost} hidden={{ postId: post.id }} submit="İlanı kapat" tone="plain" className="inline" />}</div>
        {requests.length ? <ul className="list">{requests.map((r) => <li key={r.request.id}><div><Identity riot={r.riot} name={r.name} /><p className="row" style={{ marginTop: 8 }}><span className="roles"><RoleIcon role={r.request.role} /></span>{label(ROLES, r.request.role)}<Rank riot={r.riot} /></p>{r.request.message && <p>{r.request.message}</p>}</div>
          {r.request.status === "pending" && !post.closed
            ? <ActionForm action={answerRequest} hidden={{ requestId: r.request.id }} className="inline"><button className="button primary compact" name="answer" value="yes">Kabul et</button><button className="button compact" name="answer" value="no">Reddet</button></ActionForm>
            : r.request.status === "accepted" && <p>Kabul ettin. Oyunda arkadaş olarak ekle.</p>}</li>)}</ul> : <p className="muted">Henüz istek yok. {when(post.expiresAt)} saatine kadar yayında.</p>}
      </article>)}</section>}
      <section><div className="head"><h2>Açık lobiler</h2></div>
        <form className="filters form"><label>Oyun modu<select name="mod" defaultValue={mode ?? ""}><option value="">Hepsi</option><Options map={MODES} /></select></label><button className="button">Filtrele</button></form>
        {others.length ? <ul className="lobbies">{others.map((p) => <li key={p.post.id}><div><Identity riot={p.riot} name={p.name} /><p style={{ marginTop: 10 }}><Rank riot={p.riot} /></p></div>
          <div><p className="lobby-title">{label(MODES, p.post.mode)}, {p.post.slots - p.accepted} kişi eksik</p><Wanted roles={p.post.roles} />{p.post.note && <p>{p.post.note}</p>}<p className="meta">{when(p.post.expiresAt)} saatine kadar</p>
          {asked.has(p.post.id) ? <p><strong>İstek gönderdin</strong></p> : me?.riot && <details><summary>İstek gönder</summary><ActionForm action={requestJoin} hidden={{ postId: p.post.id }} submit="Gönder">
            <label>Oynayacağın rol<select name="role" defaultValue={me.profile?.primaryRole ?? "fill"}><Options map={ROLES} /></select></label><label>Kısa not<input name="message" maxLength={200} /></label></ActionForm></details>}</div></li>)}</ul>
          : <Empty title="Açık lobi yok">İlanını açarsan diğer üyeler burada görür.</Empty>}</section>
    </div>
    <aside className="stack"><section className="panel" id="ilan-ac"><h2>İlan aç</h2>{me?.riot ? <ActionForm action={createPost} submit="Yayınla">
        <label>Oyun modu<select name="mode"><Options map={MODES} /></select></label>
        <fieldset><legend>Aradığın roller</legend><div className="checks">{Object.entries(ROLES).map(([k, v]) => <label key={k} className="check"><input type="checkbox" name="roles" value={k} /><RoleIcon role={k} />{v}</label>)}</div></fieldset>
        <div className="pair"><label>Kaç kişi?<input name="slots" type="number" min={1} max={9} defaultValue={1} required /></label><label>Süre<select name="hours"><option value="3">3 saat</option><option value="24">1 gün</option><option value="72">3 gün</option></select></label></div>
        <label>Not<textarea name="note" maxLength={200} placeholder="Örn. 21.00'de başlıyoruz." /></label></ActionForm>
        : <><p>İlan açmak ve istek göndermek için Riot hesabın bağlı olmalı.</p><Link href="/profil" className="button primary">Riot hesabını bağla</Link></>}</section>
      {sent.length > 0 && <section><h2>İsteklerin</h2><ul className="list">{sent.map((s) => <li key={s.request.id}><div><strong>{s.name}</strong>{s.riot && <span className="muted"> {s.riot.gameName}#{s.riot.tagLine}</span>}<p>{label(MODES, s.post.mode)}, {ANSWERS[s.request.status]}</p>{s.request.status === "accepted" && <p>Oyunda arkadaş olarak ekle.</p>}</div></li>)}</ul></section>}
    </aside></div></>;
}
