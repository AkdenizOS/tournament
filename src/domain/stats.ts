export type Played = { championId: number; win: boolean; kills: number; deaths: number; assists: number; cs: number; role: string; seconds: number };

const line = (list: Played[]) => {
  const sum = (f: (m: Played) => number) => list.reduce((n, m) => n + f(m), 0), wins = list.filter((m) => m.win).length;
  const kills = sum((m) => m.kills), deaths = sum((m) => m.deaths), assists = sum((m) => m.assists);
  return { games: list.length, wins, losses: list.length - wins, rate: list.length ? Math.round((wins / list.length) * 100) : 0, kills: kills / list.length, deaths: deaths / list.length, assists: assists / list.length, kda: deaths ? (kills + assists) / deaths : null, csPerMinute: sum((m) => m.cs) / (sum((m) => m.seconds) / 60) };
};
const groups = <K>(list: Played[], key: (m: Played) => K) => [...Map.groupBy(list, key)].sort(([, a], [, b]) => b.length - a.length);

/** Oyuncunun kendi son maçlarının özeti. Yetenek puanı üretmez. */
export function summarize(list: Played[]) {
  if (!list.length) return null;
  return {
    ...line(list),
    champions: groups(list, (m) => m.championId).map(([championId, m]) => ({ championId, ...line(m) })),
    roles: groups(list.filter((m) => m.role), (m) => m.role).map(([role, m]) => ({ role, games: m.length })),
  };
}
export const kdaText = (kda: number | null) => kda === null ? "Ölümsüz" : kda.toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const QUEUES: Record<number, string> = { 420: "Tek/Çift", 440: "Esnek", 400: "Normal", 430: "Normal", 480: "Hızlı", 490: "Hızlı", 450: "ARAM", 700: "Clash" };
export const queueName = (id: number) => QUEUES[id] ?? "Özel mod";
