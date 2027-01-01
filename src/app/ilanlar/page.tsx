import type { Metadata } from "next";
import Link from "next/link";
import { answerRequest, closePost, requestJoin } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { Chips } from "@/components/filters";
import { RoleIcon } from "@/components/icons";
import { LobbyComposer } from "@/components/lobby-composer";
import { OpenSeat, Seat as Flag } from "@/components/seat";
import { Identity, PageHead, Rank, type Riot, mainChampion } from "@/components/ui";
import { getDb } from "@/db";
import { getPerson, listPosts, myPosts, myRequests, myTeams } from "@/db/queries";
import { MODES, ROLES, label } from "@/domain/options";
import { requireUser } from "@/lib/auth";
import { cardArt } from "@/riot/assets";

export const metadata: Metadata = { title: "Oyun bul" };
const ANSWERS = { pending: "yanıt bekliyor", accepted: "kabul edildi", declined: "kabul edilmedi" };
type Post = { mode: string; teamId: string | null };
/** Takım ilanları oyun moduna göre değil, kendi başlığında süzülür. */
const kind = (post: Post) => post.teamId ? "takim" : post.mode;
const timeLeft = (date: Date) => {
  const minutes = Math.max(1, Math.round((date.getTime() - Date.now()) / 60_000));
  return minutes < 60 ? `${minutes} dakika kaldı` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} saat kaldı` : `${Math.round(minutes / 1440)} gün kaldı`;
};
/** Lobideki dolu yer: oyuncunun şampiyonuyla. */
async function Seat({ name, riot, profile, you }: { name: string; riot: Riot | null; profile?: Parameters<typeof mainChampion>[1]; you?: boolean }) {
  const champion = await mainChampion(riot, profile);
  return <Flag name={name} you={you} art={champion && cardArt(champion.id, champion.skin)} role={profile ? "fill" : undefined} />;
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(), db = await getDb(), q = await searchParams;
  const mode = typeof q.mod === "string" && (q.mod in MODES || q.mod === "takim") ? q.mod as keyof typeof MODES | "takim" : undefined;
  const [me, posts, mine, sent, teams] = await Promise.all([getPerson(db, user.id), listPosts(db), myPosts(db, user.id), myRequests(db, user.id), myTeams(db, user.id)]);
  const led = teams.filter((t) => t.captainId === user.id).map(({ id, name }) => ({ id, name })), memberOf = new Set(teams.map((t) => t.id));
  const asked = new Map(sent.map((s) => [s.post.id, s.request])), others = posts.filter((p) => p.post.userId !== user.id), shown = others.filter((p) => !mode || kind(p.post) === mode);
  // Hâlâ açık olan lobideki isteğin durumu kendi kartında yazar.
  const visible = new Set(others.map((p) => p.post.id)), older = sent.filter((s) => !visible.has(s.post.id));
  const champion = await mainChampion(me?.riot, me?.profile), own = me?.profile?.primaryRole ?? "fill";
  return <><PageHead title="Oyun bul" art={{ id: "TwistedFate" }} action={me?.riot && others.length > 0 && <a href="#ilan-ac" className="button primary">İlan aç</a>}>Boş role dokun, isteğin lobi sahibine gitsin. Kabul edilince oyunda birbirinizi Riot ID ile ekleyin.</PageHead><div className="wrap lobby-page">
      {mine.length > 0 && <section className="own-lobbies"><div className="head"><h2>Senin lobilerin</h2></div>{mine.map(({ post, team, requests }) => {
        const joined = requests.filter((r) => r.request.status === "accepted"), pending = post.closed ? [] : requests.filter((r) => r.request.status === "pending");
        const open = post.closed ? [] : post.roles.filter((r) => !joined.some((j) => j.request.role === r));
        return <article key={post.id} className="lobby mine"><header><h3>{team ? team.name : label(MODES, post.mode)}</h3>{team && <p className="tag">Takıma oyuncu</p>}<p className="muted">{post.closed ? "İlan kapandı" : `${post.slots - joined.length} kişi eksik, ${timeLeft(post.expiresAt)}`}</p>{!post.closed && <ActionForm action={closePost} hidden={{ postId: post.id }} className="inline"><button className="link">İlanı kapat</button></ActionForm>}</header>
          <div className="seats"><Seat name={user.name} riot={me?.riot ?? null} profile={me?.profile} you />{joined.map((r) => <Seat key={r.request.id} name={r.name} riot={r.riot} />)}{open.map((r) => <OpenSeat key={r} role={r} />)}</div>
          {joined.length > 0 && <p className="note">{team ? "Kadroya girenler: " : "Oyunda ekle: "}{joined.map((r) => r.riot ? `${r.riot.gameName}#${r.riot.tagLine}` : r.name).join(", ")}</p>}
          {pending.length > 0 ? <ul className="list">{pending.map((r) => <li key={r.request.id}><div><Identity riot={r.riot} name={r.name} /><p className="row" style={{ marginTop: 8 }}><span className="roles"><RoleIcon role={r.request.role} /></span>{label(ROLES, r.request.role)}<Rank riot={r.riot} /></p>{r.request.message && <p>{r.request.message}</p>}</div>
            <ActionForm action={answerRequest} hidden={{ requestId: r.request.id }} className="inline"><button className="button primary compact" name="answer" value="yes">{team ? "Takıma al" : "Kabul et"}</button><button className="button compact" name="answer" value="no">Reddet</button></ActionForm></li>)}</ul>
            : !post.closed && <p className="muted">İstek gelince burada onaylarsın.</p>}</article>; })}</section>}
      <section className={others.length ? "open-lobbies first-up" : "open-lobbies"}><div className="head"><h2>Açık lobiler</h2></div>
        {others.length > 0 && <div className="filter-bar"><Chips label="Oyun moduna göre süz" items={[{ href: "/ilanlar", on: !mode, label: "Hepsi", count: others.length }, ...Object.entries(MODES).map(([key, name]) => ({ href: `/ilanlar?mod=${key}`, on: mode === key, label: name, count: others.filter((p) => kind(p.post) === key).length })), { href: "/ilanlar?mod=takim", on: mode === "takim", label: "Takıma oyuncu", count: others.filter((p) => p.post.teamId).length }]} /></div>}
        {shown.length ? <ul className="lobby-list">{await Promise.all(shown.map(async (p) => { const request = asked.get(p.post.id), missing = p.post.slots - p.accepted; return <li key={p.post.id} className="lobby">
            <header><h3>{p.team ? <Link href={`/takimlar/${p.team.id}`}>{p.team.name}</Link> : label(MODES, p.post.mode)}</h3>{p.team && <p className="tag">Takıma oyuncu</p>}<p className="muted">{missing} kişi eksik, {timeLeft(p.post.expiresAt)}</p><Rank riot={p.riot} /></header>
            {p.post.note && <p className="lobby-note">{p.post.note}</p>}
            {request ? <div className="seats"><Seat name={p.name} riot={p.riot} profile={p.profile} /><div className="slot wanted-slot"><div className="slot-in"><RoleIcon role={request.role} /><span className="slot-label">{label(ROLES, request.role)}</span></div></div><p className="seat-state"><strong>{request.status === "pending" ? "İsteğin gitti" : request.status === "accepted" ? "Kadrodasın" : "Bu lobi olmadı"}</strong><span>{request.status === "pending" ? p.team ? "Kaptan onaylayınca takıma girersin." : "Lobi sahibi onaylayınca burada görürsün." : request.status === "accepted" ? p.team ? `Artık ${p.team.name} takımındasın.` : `Oyunda ekle: ${p.riot ? `${p.riot.gameName}#${p.riot.tagLine}` : p.name}` : "Başka bir lobiye istek gönderebilirsin."}</span></p></div>
              : p.team && memberOf.has(p.team.id) ? <><div className="seats"><Seat name={p.name} riot={p.riot} profile={p.profile} />{p.post.roles.map((r) => <OpenSeat key={r} role={r} />)}</div><p className="muted">Bu senin takımın.</p></>
              : me?.riot ? <ActionForm action={requestJoin} hidden={{ postId: p.post.id }} className="join"><div className="seats"><Seat name={p.name} riot={p.riot} profile={p.profile} />{p.post.roles.map((r) => <button key={r} className="slot open" name="role" value={r === "fill" ? own : r} aria-label={`${label(ROLES, r)} rolüyle ${p.team ? "takıma katılma isteği" : "istek"} gönder`}><span className="slot-in"><RoleIcon role={r} /><span className="slot-label">{label(ROLES, r)}<span>Katıl</span></span></span></button>)}</div>
                {p.team && <p className="muted join-hint">Kaptan kabul ederse takımın kadrosuna girersin.</p>}<details><summary>İsteğe not ekle</summary><textarea name="message" rows={2} maxLength={200} aria-label="Not" placeholder="Örn. Mikrofonum var." /><span className="hint">Yazdıktan sonra rolüne dokun.</span></details></ActionForm>
              : <><div className="seats"><Seat name={p.name} riot={p.riot} profile={p.profile} />{p.post.roles.map((r) => <OpenSeat key={r} role={r} />)}</div><p className="muted">Katılmak için <Link href="/profil">LoL hesabını bağla</Link>.</p></>}</li>; }))}</ul>
          : <p className="muted">{mode && others.length ? <>{mode === "takim" ? "Oyuncu arayan takım yok." : `${MODES[mode]} lobisi yok.`} <Link href="/ilanlar">Bütün lobilere bak</Link></> : me?.riot ? "Şu an açık lobi yok. Yukarıdan ilkini sen kur, üyeler burada görsün." : "Şu an açık lobi yok. Bir üye ilan açınca burada görünür."}</p>}</section>
      <section className="make" id="ilan-ac"><div className="head"><h2>Lobini kur</h2></div>{me?.riot ? <LobbyComposer key={`${mine.length}${q.takim ?? ""}`} name={user.name} art={champion && cardArt(champion.id, champion.skin)} start={mode && mode !== "takim" ? mode : "flex"} teams={led} team={led.find((t) => t.id === q.takim)?.id ?? ""} />
        : <div className="empty"><strong>Önce LoL hesabını bağla</strong><p>İlan açmak ve istek göndermek için gerekli. <Link href="/profil">Hesabımı bağla</Link></p></div>}</section>
      {older.length > 0 && <section className="sent"><div className="head"><h2>Son isteklerin</h2></div><ul className="list">{older.map((s) => <li key={s.request.id}><div><strong>{s.name}</strong>{s.request.status === "accepted" && !s.team && s.riot && <span className="muted"> {s.riot.gameName}#{s.riot.tagLine}</span>}<p className="muted">{s.team ? s.team.name : label(MODES, s.post.mode)}, {label(ROLES, s.request.role)}: {ANSWERS[s.request.status]}</p></div></li>)}</ul></section>}
    </div></>;
}
