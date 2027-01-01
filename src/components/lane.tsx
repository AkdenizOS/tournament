"use client";
import { useEffect, useRef } from "react";

const WAVE = [0, 1, 2, 3];
/** İki takımın minyonları ortada çarpışır. Yalnızca ekrandayken çalışır. */
export function Lane() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!, observer = new IntersectionObserver(([entry]) => el.classList.toggle("moving", entry!.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div className="lane" ref={ref} aria-hidden>{["", "red"].flatMap((team) => WAVE.map((i) => <i key={team + i} className={team} style={{ "--i": i } as React.CSSProperties} />))}<b /></div>;
}
