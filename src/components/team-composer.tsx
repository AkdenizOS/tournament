"use client";
import { useState } from "react";
import { createTeam } from "@/actions";
import { LANES, type Lane } from "@/domain/lineup";
import { ActionForm } from "./action-form";
import { OpenSeat, Seat } from "./seat";

/** "Falez Kartalları" için FK, tek kelimede ilk üç harf. */
const suggest = (name: string) => {
  const words = name.toLocaleUpperCase("tr").split(/\s+/).map((w) => w.replace(/[^\p{Lu}\p{N}]/gu, "")).filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join("") : words[0]?.slice(0, 3) ?? "").slice(0, 5);
};
/** Takım, adı yazılırken kadrosuyla birlikte görünür; kurucu kaptan olarak kendi rolünde durur. */
export function TeamComposer({ name: captain, art, role }: { name: string; art: string | null; role: string }) {
  const [name, setName] = useState(""), [tag, setTag] = useState<string | null>(null), shown = tag ?? suggest(name);
  const own = LANES.find((l) => l === role) ?? "mid";
  return <ActionForm action={createTeam} className="form composer team-composer">
    <div className="crew"><p className="team-name" data-empty={!name.trim() || undefined}><strong>{name.trim() || "Takımının adı"}</strong><span>{shown || "KISA"}</span></p>
      <div className="seats five" aria-hidden>{LANES.map((l: Lane) => l === own ? <Seat key={l} name={captain} art={art} role={l} you sub="Kaptan" /> : <OpenSeat key={l} role={l} />)}</div></div>
    <div className="terms">
      <label>Takım adı<input name="name" value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={28} required autoComplete="off" placeholder="Örn. Falez Kartalları" /></label>
      <label>Kısaltma<input name="tag" value={shown} onChange={(e) => setTag(e.target.value.toLocaleUpperCase("tr") || null)} minLength={2} maxLength={5} required autoComplete="off" /><span className="hint">Eşleşmelerde görünür. Biz önerdik, değiştirebilirsin.</span></label>
      <p className="muted">Kaptan sen olursun. Gelen istekleri sen onaylarsın.</p>
      <button className="button primary" type="submit">Takımı kur</button></div>
  </ActionForm>;
}
