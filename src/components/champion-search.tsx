"use client";
import Link from "next/link";
import { useState } from "react";
import { plain } from "@/lib/plain";

type Item = { id: string; name: string; style: React.CSSProperties };

export function ChampionSearch({ items, selected }: { items: Item[]; selected: string }) {
  const [query, setQuery] = useState(""), found = items.filter((i) => plain(i.name).includes(plain(query)));
  return <div className="form"><label>Ara<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Örn. Rammus" autoComplete="off" /></label>
    {found.length ? <ul className="champion-grid">{found.map((c) => <li key={c.id}><Link href={`/profil/vitrin?sampiyon=${c.id}`} scroll={false} aria-current={c.id === selected ? "true" : undefined}><i style={c.style} />{c.name}</Link></li>)}</ul>
      : <p className="muted">Bu adla şampiyon yok.</p>}</div>;
}
