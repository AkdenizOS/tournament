"use client";
import { useState } from "react";
import { inviteAction } from "@/actions";
import { plain } from "@/lib/plain";
import { ActionForm } from "./action-form";

/** Bağlantıyı WhatsApp'ta açar veya panoya kopyalar. */
export function ShareInvite({ team, url }: { team: string; url: string }) {
  const [copied, setCopied] = useState(false), text = `${team} takımına gel, LoL turnuvasına birlikte girelim: ${url}`;
  const copy = () => navigator.clipboard.writeText(url).then(() => setCopied(true), () => {});
  return <div className="share"><div className="row"><a className="button primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">WhatsApp&apos;tan gönder</a>
    <button type="button" className="button" onClick={copy}>{copied ? "Kopyalandı" : "Bağlantıyı kopyala"}</button></div>
    <input readOnly value={url} aria-label="Davet bağlantısı" onFocus={(e) => e.target.select()} /></div>;
}

type Item = { id: string; name: string; riotId: string; detail: string };
const SHOWN = 6;
/** Oyuncular listesinden arayıp davet etme. */
export function InvitePicker({ teamId, items }: { teamId: string; items: Item[] }) {
  const [query, setQuery] = useState(""), found = items.filter((i) => plain(`${i.name}${i.riotId}`).includes(plain(query)));
  return <div className="form"><label>Oyuncu ara<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Adı veya Riot ID'si" autoComplete="off" /></label>
    {found.length ? <ul className="list">{found.slice(0, SHOWN).map((p) => <li key={p.id}><div><strong>{p.name}</strong><br /><span className="muted">{p.riotId}, {p.detail}</span></div>
      <ActionForm action={inviteAction} hidden={{ teamId, memberId: p.id, do: "send" }} className="inline"><button className="button compact" aria-label={`${p.name} oyuncusunu davet et`}>Davet et</button></ActionForm></li>)}</ul>
      : <p className="muted">{items.length ? "Bu adla oyuncu yok. Ona bağlantıyı gönder." : "Davet edebileceğin başka oyuncu yok. Arkadaşına bağlantıyı gönder."}</p>}
    {found.length > SHOWN && <p className="muted">{found.length - SHOWN} oyuncu daha var, adını yazarak bul.</p>}</div>;
}
