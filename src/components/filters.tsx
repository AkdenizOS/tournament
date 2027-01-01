"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Pending } from "./motion";

type Chip = { href: string; on: boolean; label: string; icon?: React.ReactNode; count?: number };
/** Tek dokunuşla süzgeç; ayrı bir "Filtrele" adımı yok. */
export function Chips({ label, items }: { label: string; items: Chip[] }) {
  return <nav className="chips" aria-label={label}>{items.map((c) =>
    <Link key={c.label} href={c.href} replace scroll={false} className="chip" aria-current={c.on ? "true" : undefined}>{c.icon}{c.label}{c.count !== undefined && <small>{c.count}</small>}<Pending /></Link>)}</nav>;
}
export function FilterSelect({ label, value, options }: { label: string; value: string; options: { href: string; value: string; label: string }[] }) {
  const router = useRouter(), [pending, start] = useTransition();
  return <label className="chip-select" aria-busy={pending}><span>{label}</span>
    <select value={value} onChange={(e) => { const next = options.find((o) => o.value === e.target.value)!; start(() => router.replace(next.href, { scroll: false })); }}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
