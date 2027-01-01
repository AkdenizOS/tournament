"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ICONS } from "./icons";
import { Pending } from "./motion";

const LINKS = [["/turnuvalar", "Turnuvalar", "cup"], ["/ilanlar", "Oyun bul", "swords"], ["/oyuncular", "Oyuncular", "helm"], ["/takimlar", "Takımlar", "shield"]] as const;
/** Masaüstünde üstte, telefonda başparmağın altında. */
export function Nav({ teamRequests, live }: { teamRequests: number; live: boolean }) {
  const path = usePathname();
  return <nav className="nav" aria-label="Ana gezinme">{LINKS.map(([href, name, icon]) =>
    <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined}>{NAV_ICONS[icon]}{name}{href === "/turnuvalar" && live && <b className="badge live-dot" role="img" aria-label="Canlı maç var" />}{href === "/takimlar" && teamRequests > 0 && <b className="badge" aria-label={`${teamRequests} katılma isteği`}>{teamRequests}</b>}<Pending /></Link>)}</nav>;
}
