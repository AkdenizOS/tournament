/** Rol işaretleri: vadinin küçük haritası, oynanan koridor dolu. */
const LANES: Record<string, React.ReactNode> = {
  top: <><path opacity=".35" d="M21 7v14H7l3-3h8v-8z" /><path d="M3 3h15l-3.5 3.5h-8v8L3 18z" /><path opacity=".35" d="M10 10h4v4h-4z" /></>,
  jungle: <path d="M12 2c2 3 3 6 2.600 9.500C16 8.500 18 6.500 21 5c-2 4-2 8-5 11.500L12 22l-4-5.500C5 13 5 9 3 5c3 1.500 5 3.500 6.400 6.500C9 8 10 5 12 2z" />,
  mid: <><path opacity=".35" d="M3 3h10l-3 3H6v4l-3 3zM21 21H11l3-3h4v-4l3-3z" /><path d="M17 3h4v4L7 21H3v-4z" /></>,
  adc: <><path opacity=".35" d="M3 17V3h14l-3 3H6v8z" /><path d="M21 21H6l3.500-3.500h8v-8L21 6z" /><path opacity=".35" d="M10 10h4v4h-4z" /></>,
  support: <path d="M12 8l3-4H9zM10.500 10 7 7H1l2.500 3.500L7 11l-1.500 3L9 15zM13.500 10 17 7h6l-2.500 3.500L17 11l1.500 3L15 15zM12 10l2.500 8L12 21l-2.500-3z" />,
  fill: <path d="M10.3 2h3.4l-.5 6.300 5.200-3.600 1.700 2.900-5.700 2.700 5.700 2.700-1.700 2.900-5.200-3.600.5 6.300h-3.4l.5-6.300-5.200 3.600-1.700-2.900L9.600 10.300 3.900 7.600l1.700-2.900 5.200 3.600z" transform="translate(0 1.700)" />,
  star: <path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />,
};
const svg = { viewBox: "0 0 24 24", "aria-hidden": true, className: "icon" } as const;
export const RoleIcon = ({ role }: { role: string }) => <svg {...svg} fill="currentColor">{LANES[role] ?? LANES.fill}</svg>;

const line = { ...svg, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const NAV_ICONS = {
  cup: <svg {...line}><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v4M8 21h8M9 18h6" /></svg>,
  swords: <svg {...line}><path d="M4 3l12 12M20 3L8 15M4 3v4M20 3v4M13 18l5-5M11 18l-5-5M16 16l4 5M8 16l-4 5" /></svg>,
  helm: <svg {...line}><path d="M12 2c5 2 7 5 7 10v6l-5 4v-8l4-3M12 2C7 4 5 7 5 12v6l5 4v-8l-4-3M12 2v9" /></svg>,
  shield: <svg {...line}><path d="M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5zM12 7v10M8 11h8" /></svg>,
};
/** Derece taşı. Kademe yükseldikçe kanat eklenir. */
const TIERS = ["iron", "bronze", "silver", "gold", "platinum", "emerald", "diamond", "master", "grandmaster", "challenger"];
export function RankGem({ tier }: { tier?: string }) {
  const level = tier ? TIERS.indexOf(tier) : -1;
  return <svg viewBox="0 0 20 22" fill="currentColor" aria-hidden>
    <path d="M10 1l5 6-5 12-5-12z" opacity={level < 0 ? 0.5 : 1} /><path d="M10 1l5 6H5z" fill="#fff" opacity=".35" />
    {level >= 3 && <path d="M4 9l4 11L1 12zM16 9l-4 11 7-8z" opacity=".75" />}{level >= 7 && <path d="M3 2l2 4-4 4zM17 2l-2 4 4 4z" />}
  </svg>;
}
