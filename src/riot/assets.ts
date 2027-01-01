const DD = "https://ddragon.leagueoflegends.com";
/** sprite: 48x48 yüzlerin toplu dosyası (480x144) içindeki yeri. */
export type Champion = { id: string; name: string; sprite: { file: string; x: number; y: number } };
type Assets = { version: string; champions: Record<string, Champion> };
const FALLBACK: Assets = { version: "16.24.1", champions: {} };
const store = globalThis as typeof globalThis & { __dd?: { at: number; value: Promise<Assets> } };

/** Simge adresi ve şampiyon adları için Riot'un açık varlık sunucusu (Data Dragon); günde bir yenilenir. */
export function riotAssets(): Promise<Assets> {
  if (store.__dd && Date.now() - store.__dd.at < 86_400_000) return store.__dd.value;
  const value = (async () => {
    // Yeni açılan sunucuda ilk istek bazen düşer; bir kez daha denenir.
    const json = async <T,>(url: string) => {
      const get = async () => {
        const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!r.ok) throw new Error(`Data Dragon ${r.status}`);
        return r.json() as Promise<T>;
      };
      return get().catch(get);
    };
    const version = (await json<string[]>(`${DD}/api/versions.json`))[0]!;
    const list = await json<{ data: Record<string, { id: string; key: string; name: string; image: { sprite: string; x: number; y: number } }> }>(`${DD}/cdn/${version}/data/tr_TR/champion.json`);
    return { version, champions: Object.fromEntries(Object.values(list.data).map((c) => [c.key, { id: c.id, name: c.name, sprite: { file: c.image.sprite, x: c.image.x, y: c.image.y } }])) };
  })().catch(() => { store.__dd = undefined; return FALLBACK; });
  store.__dd = { at: Date.now(), value };
  return value;
}
export const iconUrl = (version: string, id: number) => `${DD}/cdn/${version}/img/profileicon/${id}.png`;
export type Skin = { num: number; name: string };
const skinStore = new Map<string, Promise<Skin[]>>();
/** Şampiyonun kostümleri. Renk çeşitlerinin (kroma) ayrı çizimi olmadığı için listede yoktur. */
export function championSkins(version: string, champion: Champion): Promise<Skin[]> {
  const key = `${version}/${champion.id}`;
  let skins = skinStore.get(key);
  if (!skins) {
    skins = (async () => {
      const r = await fetch(`${DD}/cdn/${version}/data/tr_TR/champion/${champion.id}.json`, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(`Data Dragon ${r.status}`);
      const { data } = await r.json() as { data: Record<string, { skins: { num: number; name: string; parentSkin?: number }[] }> };
      return Object.values(data)[0]!.skins.filter((x) => x.parentSkin === undefined).map((x) => ({ num: x.num, name: x.num === 0 ? champion.name : x.name }));
    })();
    skins.catch(() => skinStore.delete(key));
    skinStore.set(key, skins);
  }
  return skins;
}
/** Çizim dosyalarında tek farklı yazılan ad. */
const artId = (champion: string) => champion === "Fiddlesticks" ? "FiddleSticks" : champion;
export const spriteStyle = (version: string, { file, x, y }: Champion["sprite"]) =>
  ({ backgroundImage: `url(${DD}/cdn/${version}/img/sprite/${file})`, backgroundSize: "1000% 300%", backgroundPosition: `${(x / 432) * 100}% ${(y / 96) * 100}%` });
/** Yükleme ekranı kartı, 308x560. */
export const cardArt = (champion: string, skin = 0) => `${DD}/cdn/img/champion/loading/${artId(champion)}_${skin}.jpg`;
/** Yatay çizim, 1280x720. */
export const wideArt = (champion: string, skin = 0) => `${DD}/cdn/img/champion/centered/${artId(champion)}_${skin}.jpg`;
export const squareArt = (version: string, champion: string) => `${DD}/cdn/${version}/img/champion/${champion}.png`;
/** Yakın plan yüz, 380x380. Büyük balonlar için. */
export const tileArt = (champion: string, skin = 0) => `${DD}/cdn/img/champion/tiles/${artId(champion)}_${skin}.jpg`;
