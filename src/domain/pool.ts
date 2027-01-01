import { packEnclose, packSiblings } from "d3-hierarchy";

export type Bubble<T> = T & { x: number; y: number; r: number };
/** Alanı puanla orantılı balonları iç içe dizer. Koordinatlar 0-100 arası, daire tam sığar. */
export function packPool<T extends { points: number }>(items: T[], gap = 0.25): { bubbles: Bubble<T>[]; unit: number } {
  const circles = items.filter((i) => i.points > 0).sort((a, b) => b.points - a.points).map((item) => ({ item, x: 0, y: 0, r: Math.sqrt(item.points) }));
  if (!circles.length) return { bubbles: [], unit: 0 };
  packSiblings(circles);
  const outer = packEnclose(circles), k = 50 / outer.r;
  return { unit: k, bubbles: circles.map((c) => ({ ...c.item, x: 50 + (c.x - outer.x) * k, y: 50 + (c.y - outer.y) * k, r: Math.max(c.r * k - gap / 2, c.r * k * 0.85) })) };
}
