"use client";
/* eslint-disable @next/next/no-img-element -- Riot görselleri Data Dragon'dan doğrudan gelir. */
import { type Simulation, type SimulationNodeDatum, forceCollide, forceSimulation, forceX, forceY } from "d3-force";
import { useEffect, useRef, useState } from "react";

export type PoolBubble = { id: number; name: string; art: string | null; sprite?: React.CSSProperties; level: number; points: number; grade: string; played: string; place: number | null; x: number; y: number; r: number };
type Node = SimulationNodeDatum & { r: number; home: [number, number] };

const LEGEND = [100_000, 50_000, 20_000, 5_000];

/** Balona dokununca ayrıntısı açılır. Fareyle sürüklenince ötekileri iter, bırakınca yerine döner. */
export function ChampionPool({ bubbles, unit }: { bubbles: PoolBubble[]; unit: number }) {
  const [chosen, setChosen] = useState(bubbles[0]!.id);
  // Dairenin dışında kalan köşeye sığan en büyük ölçekler.
  const legend = LEGEND.filter((n) => Math.sqrt(n) * unit * 2 < 15);
  const box = useRef<HTMLDivElement>(null), sim = useRef<Simulation<Node, undefined>>(null), nodes = useRef<Node[]>([]);
  const active = bubbles.find((b) => b.id === chosen) ?? bubbles[0]!;

  useEffect(() => {
    // Yarıda kalan görsel isteklerini bir kez yineler; hata, sayfa etkileşime hazır olmadan da düşebilir.
    const again = (img: HTMLImageElement) => { if (!img.dataset.again) { img.dataset.again = "1"; img.src = `${img.src}?2`; } };
    for (const img of box.current!.querySelectorAll("img")) {
      if (img.complete && !img.naturalWidth) again(img);
      else img.addEventListener("error", () => again(img), { once: true });
    }
    return () => { sim.current?.stop(); };
  }, []);

  function simulation() {
    if (sim.current) return sim.current;
    nodes.current = bubbles.map((b) => ({ x: b.x, y: b.y, r: b.r, home: [b.x, b.y] }));
    const elements = [...box.current!.querySelectorAll<HTMLElement>("[data-bubble]")];
    sim.current = forceSimulation(nodes.current).alphaDecay(0.035).velocityDecay(0.3)
      .force("x", forceX<Node>((n) => n.home[0]).strength(0.09)).force("y", forceY<Node>((n) => n.home[1]).strength(0.09))
      .force("collide", forceCollide<Node>((n) => n.r).strength(0.8).iterations(2))
      .on("tick", () => nodes.current.forEach((n, i) => { const el = elements[i]; if (el) el.style.transform = `translate(${(n.x! - n.home[0]).toFixed(2)}cqw, ${(n.y! - n.home[1]).toFixed(2)}cqw)`; }));
    return sim.current;
  }
  function drag(event: React.PointerEvent, index: number) {
    // Dokunmatikte sürükleme sayfayı kaydırır; orada yalnızca dokunma çalışır.
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    event.preventDefault();
    const rect = box.current!.getBoundingClientRect(), s = simulation(), node = nodes.current[index]!;
    const at = (e: { clientX: number; clientY: number }) => [((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100] as const;
    const [sx, sy] = at(event), dx = node.x! - sx, dy = node.y! - sy, stop = new AbortController();
    window.addEventListener("pointermove", (e) => { const [x, y] = at(e); node.fx = x + dx; node.fy = y + dy; s.alphaTarget(0.3).restart(); }, { signal: stop.signal });
    for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, () => { node.fx = node.fy = null; s.alphaTarget(0); stop.abort(); }, { signal: stop.signal });
  }

  return <div className="pool">
    <div className="pool-detail" aria-live="polite" data-grade={active.grade}><strong>{active.name}</strong>
      <dl><div><dt>Seviye</dt><dd>{active.level}</dd></div><div><dt>Puan</dt><dd>{active.points.toLocaleString("tr-TR")}</dd></div><div><dt>Son oynadığı</dt><dd>{active.played}</dd></div>{active.place && <div><dt>Toplulukta</dt><dd>{active.place}.</dd></div>}</dl></div>
    <div className="pool-chart" ref={box} role="group" aria-label={`${bubbles.length} şampiyonluk havuz. Balon ne kadar büyükse ustalık puanı o kadar yüksek.`}>
      {bubbles.map((b, i) => <button key={b.id} type="button" data-bubble data-grade={b.grade} className={i < 12 ? "major" : undefined} tabIndex={i < 10 ? 0 : -1} aria-pressed={b.id === active.id} aria-label={`${b.name}, ${b.level}. seviye`} title={b.name}
        style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.r * 2}%`, "--i": i, ...b.sprite } as React.CSSProperties} onClick={() => setChosen(b.id)} onPointerDown={(e) => drag(e, i)}>
        {b.art && <img src={b.art} alt="" draggable={false} />}</button>)}
      <div className="pool-legend" aria-hidden style={{ width: `${Math.sqrt(legend[0] ?? 0) * unit * 2}cqw` }}>{legend.map((n) => <i key={n} style={{ width: `${Math.sqrt(n) * unit * 2}cqw` }}><span>{n / 1000} bin</span></i>)}</div>
    </div>
  </div>;
}
