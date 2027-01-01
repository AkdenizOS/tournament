"use client";
import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition, useEffect } from "react";

/** Sayfa değişiminde içerik yumuşakça yer değiştirir; süzgeç gibi aynı sayfadaki değişimler buna girmez. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return <ViewTransition key={usePathname()} enter="page" exit="page" default="none"><div>{children}</div></ViewTransition>;
}
/** Bağlantının içinde durur: sunucu yanıtı gecikirse tıklamanın alındığını gösterir. */
export function Pending() {
  return <span className="pending" data-on={useLinkStatus().pending || undefined} aria-hidden />;
}
/** Fareyi izleyen kart eğimi. Tek dinleyici bütün [data-tilt] kartlarına bakar, kare başına bir kez yazar. */
export function Tilt() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let card: HTMLElement | null = null, frame = 0, x = 0, y = 0;
    const reset = () => { card?.style.removeProperty("--rx"); card?.style.removeProperty("--ry"); card = null; };
    const draw = () => {
      frame = 0;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--ry", `${(((x - r.left) / r.width - 0.5) * 14).toFixed(1)}deg`);
      card.style.setProperty("--rx", `${((0.5 - (y - r.top) / r.height) * 10).toFixed(1)}deg`);
    };
    const move = (e: PointerEvent) => {
      const next = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tilt]") : null;
      if (next !== card) { reset(); card = next; }
      if (!card) return;
      x = e.clientX; y = e.clientY;
      frame ||= requestAnimationFrame(draw);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", reset); };
  }, []);
  return null;
}
