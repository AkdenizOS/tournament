export const ROLES = { top: "Üst", jungle: "Orman", mid: "Orta", adc: "Nişancı", support: "Destek", fill: "Fark etmez" } as const;
export const MODES = { solo: "Tek/Çift", flex: "Esnek", normal: "Normal", aram: "ARAM", custom: "Özel 5v5" } as const;
export const FORMATS = { league: "Lig", knockout: "Eleme", league_playoff: "Lig + playoff" } as const;
export const STATUSES = { registration: "Kayıt açık", league: "Lig oynanıyor", playoff: "Eleme turları", finished: "Bitti", cancelled: "İptal" } as const;
export const TIERS = {
  IRON: "Demir", BRONZE: "Bronz", SILVER: "Gümüş", GOLD: "Altın", PLATINUM: "Platin", EMERALD: "Zümrüt",
  DIAMOND: "Elmas", MASTER: "Ustalık", GRANDMASTER: "Üstatlık", CHALLENGER: "Şampiyonluk",
} as const;
export const label = (map: Record<string, string>, key: string) => map[key] ?? key;

/** İlan sahibi dışında aranabilecek en fazla kişi. */
export const MAX_SLOTS: Record<keyof typeof MODES, number> = { solo: 1, flex: 4, normal: 4, aram: 4, custom: 9 };

export function rankText(rank: { tier: string; division: string; lp: number } | null | undefined) {
  if (!rank) return "Derecesiz";
  const apex = ["MASTER", "GRANDMASTER", "CHALLENGER"].includes(rank.tier);
  return `${label(TIERS, rank.tier)}${apex ? "" : ` ${rank.division}`} · ${rank.lp} LP`;
}
