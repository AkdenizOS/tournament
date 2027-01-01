"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { createPost } from "@/actions";
import { MAX_SLOTS, MODES, ROLES } from "@/domain/options";
import { ActionForm } from "./action-form";
import { RoleIcon } from "./icons";

type Mode = keyof typeof MODES;
const HOURS = [["3", "3 saat"], ["24", "1 gün"], ["72", "3 gün"]] as const;

/** İlan formu, kurulan lobinin kendisidir: aranan rol flamasına dokunularak seçilir. */
export function LobbyComposer({ name, art, start, teams, team: first }: { name: string; art: string | null; start: Mode; teams: { id: string; name: string }[]; team: string }) {
  const [team, setTeam] = useState(first), [mode, setMode] = useState<Mode>(start), [roles, setRoles] = useState<string[]>([]), [wanted, setWanted] = useState<number | null>(null);
  // Takım aramak bir akşamda bitmez; süre ona göre başlar.
  const [hours, setHours] = useState(first ? "72" : "3");
  const max = team ? 5 : MAX_SLOTS[mode], slots = Math.min(max, wanted ?? Math.max(1, roles.length));
  return <ActionForm action={createPost} className="form composer">
    <fieldset className="crew"><legend>{roles.length ? team ? "Takımına aradıkların" : "Lobin" : "Kimi arıyorsun? Rolün flamasına dokun."}</legend><div className="seats">
      <div className="slot you" aria-hidden><div className="slot-in">{art && <img src={art} alt="" width={308} height={560} />}<span className="slot-label">{name}</span></div></div>
      {Object.entries(ROLES).map(([key, text]) => <label key={key} className="slot open pick"><input type="checkbox" name="roles" value={key} checked={roles.includes(key)} onChange={(e) => setRoles(e.target.checked ? [...roles, key] : roles.filter((r) => r !== key))} />
        <span className="slot-in"><RoleIcon role={key} /><span className="slot-label">{text}<span>{roles.includes(key) ? "Aranıyor" : "Ekle"}</span></span></span></label>)}</div></fieldset>
    <div className="terms">
      {teams.length > 0 && <fieldset><legend>Ne için arıyorsun?</legend><div className="segments even purpose">{[{ id: "", name: "Bugünkü oyun" }, ...teams].map((t) =>
        <label key={t.id}><input type="radio" name="teamId" value={t.id} checked={team === t.id} onChange={() => { setTeam(t.id); setHours(t.id ? "72" : "3"); }} />{t.id && <small>Takımıma</small>}{t.name}</label>)}</div></fieldset>}
      {team ? <><input type="hidden" name="mode" value="custom" /><p className="note">Kabul ettiğin kişi doğrudan takımının kadrosuna girer.</p></> : <fieldset><legend>Oyun modu</legend><div className="segments modes">{Object.entries(MODES).map(([key, text]) =>
        <label key={key}><input type="radio" name="mode" value={key} checked={mode === key} onChange={() => setMode(key as Mode)} />{text}</label>)}</div></fieldset>}
      <fieldset><legend>Ne kadar yayında kalsın?</legend><div className="segments even">{HOURS.map(([value, text]) =>
        <label key={value}><input type="radio" name="hours" value={value} checked={hours === value} onChange={() => setHours(value)} />{text}</label>)}</div></fieldset>
      <input type="hidden" name="slots" value={slots} />
      <div className="stepper" role="group" aria-label="Aranan kişi sayısı"><span>{max === 1 ? "Bu modda bir kişi aranır" : "Kaç kişi lazım?"}</span>
        {max > 1 && <><button type="button" aria-label="Azalt" disabled={slots <= 1} onClick={() => setWanted(slots - 1)}>−</button><output>{slots}</output><button type="button" aria-label="Artır" disabled={slots >= max} onClick={() => setWanted(slots + 1)}>+</button></>}</div>
      <label>Not <span className="muted">(istersen)</span><input name="note" maxLength={200} placeholder="Örn. 21.00'de başlıyoruz." autoComplete="off" /></label>
      <button className="button primary" type="submit">İlanı yayınla</button></div>
  </ActionForm>;
}
