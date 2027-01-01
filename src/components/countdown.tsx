"use client";
import { useEffect, useState } from "react";

/** Başlangıca kalan süre. Dakikada bir güncellenir. */
export function Countdown({ to, now: first }: { to: number; now: number }) {
  const [now, setNow] = useState(first);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.floor((to - now) / 60_000);
  if (minutes <= 0) return null;
  const parts = [[Math.floor(minutes / 1440), "gün"], [Math.floor(minutes / 60) % 24, "saat"], [minutes % 60, "dakika"]] as const;
  return <dl className="countdown" aria-label="Başlangıca kalan süre">{parts.map(([n, unit]) => <div key={unit}><dd>{n}</dd><dt>{unit}</dt></div>)}</dl>;
}
