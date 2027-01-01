"use client";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import type { FormState } from "@/actions";
import { LANES } from "@/domain/lineup";
import { ROLES, label } from "@/domain/options";
import { RoleIcon } from "./icons";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
type Props = {
  /** Bir rol: takımdaki yeri. İki rol: birinci ve ikinci tercih. */
  value: string[];
  /** Verilirse seçim hemen kaydedilir, verilmezse formla birlikte gider. */
  action?: Action;
  hidden?: Record<string, string>;
  label?: string;
};
const NAMES = ["primaryRole", "secondaryRole"];
const TITLES = ["Birinci tercihin", "İkinci tercihin"];

/** LoL lobisindeki rol seçimi: yuvarlağa dokununca roller şerit hâlinde açılır. */
export function RoleSlots({ value, action, hidden = {}, label: title }: Props) {
  const [saved, setSaved] = useState(value), [shown, show] = useOptimistic(saved), [, start] = useTransition();
  const [open, setOpen] = useState<number | null>(null), [error, setError] = useState<string>();
  const strip = useRef<HTMLDivElement>(null), buttons = useRef<(HTMLButtonElement | null)[]>([]), id = useId(), key = value.join();
  // Başka bir yerden değişince (takım arkadaşıyla yer değiştirme) yeni değeri al.
  useEffect(() => { setSaved(key.split(",")); }, [key]);
  const pair = value.length > 1, options = pair || shown[0] === "fill" ? [...LANES, "fill"] : LANES;

  function toggle(i: number) {
    const el = strip.current!, button = buttons.current[i]!.getBoundingClientRect();
    if (open === i) { el.hidePopover(); return; }
    setOpen(i);
    el.showPopover();
    const width = el.offsetWidth, height = el.offsetHeight, center = button.left + button.width / 2, left = Math.min(Math.max(center - width / 2, 8), innerWidth - width - 8);
    // Şerit LoL'deki gibi yuvarlağın üstünde açılır; yer yoksa altına iner.
    const above = button.top - height - 16 > 70;
    el.dataset.below = above ? "" : "1";
    el.style.left = `${left}px`; el.style.top = `${above ? button.top - height - 14 : button.bottom + 14}px`;
    el.style.setProperty("--tip", `${center - left}px`);
    el.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (open === null) return;
    const close = () => strip.current?.hidePopover();
    addEventListener("scroll", close, { passive: true }); addEventListener("resize", close);
    return () => { removeEventListener("scroll", close); removeEventListener("resize", close); };
  }, [open]);

  function pick(role: string) {
    const i = open ?? 0, next = [...shown];
    // Öteki yuvarlaktaki rol seçilirse ikisi yer değiştirir.
    if (pair && role !== "fill" && next[1 - i] === role) next[1 - i] = next[i]!;
    next[i] = role;
    if (pair && next[0] === "fill") next[1] = "fill";
    strip.current!.hidePopover(); buttons.current[i]?.focus({ preventScroll: true });
    if (!action) { setSaved(next); return; }
    const form = new FormData();
    for (const [name, v] of Object.entries(hidden)) form.set(name, v);
    if (pair) next.forEach((r, n) => form.set(NAMES[n]!, r)); else form.set("role", role);
    setError(undefined);
    start(async () => { show(next); const result = await action({}, form); if (result.error) setError(result.error); else setSaved(next); });
  }
  return <div className="role-slots" role="group" aria-label={title ?? "Rol tercihin"}>
    {shown.map((role, i) => i === 1 && shown[0] === "fill" ? null : <button key={i} ref={(el) => { buttons.current[i] = el; }} type="button" className={i ? "role-slot second" : "role-slot"} aria-haspopup="true" aria-expanded={open === i} aria-controls={id}
      aria-label={`${pair ? TITLES[i] : title ?? "Rolün"}: ${label(ROLES, role)}`} title={`${pair ? `${TITLES[i]}: ` : ""}${label(ROLES, role)}`} onPointerDown={(e) => { if (open === i) e.preventDefault(); }} onClick={() => toggle(i)}><span key={role}><RoleIcon role={role} /></span></button>)}
    {!action && shown.map((role, i) => <input key={i} type="hidden" name={NAMES[i]} value={role} />)}
    <div ref={strip} id={id} popover="auto" className="role-strip" onToggle={(e) => { if (e.newState === "closed") setOpen(null); }}>
      <p>{pair ? TITLES[open ?? 0] : title ?? "Takımdaki rolün"}</p><div>{options.map((r) => <button key={r} type="button" aria-pressed={shown[open ?? 0] === r} data-other={pair && shown[1 - (open ?? 0)] === r && r !== "fill" ? "" : undefined} aria-label={label(ROLES, r)} onClick={() => pick(r)}><RoleIcon role={r} /><span>{label(ROLES, r)}</span></button>)}</div></div>
    {error && <p role="alert" className="message error">{error}</p>}</div>;
}
