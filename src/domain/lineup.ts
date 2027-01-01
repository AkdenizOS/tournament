export const LANES = ["top", "jungle", "mid", "adc", "support"] as const;
export type Lane = (typeof LANES)[number];
type Player = { primary: string; secondary: string; fixed?: string | null };

/** Oyuncuları beş role dağıtır: önce ana rol, sonra ikinci rol, kalanlar boş yerlere. Sıra önceliktir.
    Kadro tamsa takımda seçilmiş roller (fixed) hepsinden önce gelir. */
export function lineup<T extends Player>(players: T[]): Record<Lane, T | null> {
  const slots: Record<Lane, T | null> = { top: null, jungle: null, mid: null, adc: null, support: null };
  let left = players;
  const place = (pick: (p: T) => string | undefined) => {
    left = left.filter((p) => { const lane = LANES.find((l) => l === pick(p)); if (!lane || slots[lane]) return true; slots[lane] = p; return false; });
  };
  if (players.length >= LANES.length) place((p) => p.fixed ?? undefined);
  place((p) => p.primary);
  place((p) => p.secondary);
  place(() => LANES.find((l) => !slots[l]));
  return slots;
}
