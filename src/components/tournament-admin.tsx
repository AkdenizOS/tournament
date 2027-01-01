import { tournamentAction } from "@/actions";
import { MAX_TEAMS, MIN_PLAYERS, MIN_TEAMS, TEAM_SIZE, drawPlan } from "@/domain/tournament";
import { ActionForm } from "./action-form";
import { inputDate } from "./ui";

type Cup = { id: string; name: string; description: string; bestOf: number; finalBestOf: number | null; maxTeams: number; startsAt: Date; status: string; kickChannel: string; casterId: string | null };
const SERIES = [[1, "Tek oyun"], [3, "3 oyunluk seri"], [5, "5 oyunluk seri"]] as const;

/** Turun adı, çıkma ekiyle. */
const FROM: Record<string, string> = { "Yarı final": "yarı finalden", "Çeyrek final": "çeyrek finalden", "Son 16": "son 16'dan", "Son 32": "son 32'den" };

/** Turnuva açarken ve düzenlerken aynı alanlar. */
export function TournamentFields({ cup }: { cup?: Cup }) {
  const locked = cup && cup.status !== "registration";
  return <><label>Turnuva adı<input name="name" minLength={4} maxLength={60} required defaultValue={cup?.name} /></label>
    <div className="pair"><label>Başlangıç<input name="startsAt" type="datetime-local" required defaultValue={cup && inputDate(cup.startsAt)} /></label>
      {locked ? <input type="hidden" name="maxTeams" value={cup.maxTeams} /> : <label>En fazla takım<input name="maxTeams" type="number" inputMode="numeric" min={MIN_TEAMS} max={MAX_TEAMS} required defaultValue={cup?.maxTeams ?? 16} /></label>}</div>
    {!locked && <p className="hint">Sınırın dolması gerekmez. Kaç takım kayıtlıysa eleme ona göre kurulur, sınırı sonradan da değiştirebilirsin.</p>}
    <div className="pair"><label>Maçlar<select name="bestOf" defaultValue={cup?.bestOf ?? 1}>{SERIES.map(([n, text]) => <option key={n} value={n}>{text}</option>)}</select></label>
      <label>Final<select name="finalBestOf" defaultValue={cup ? cup.finalBestOf ?? "" : 3}><option value="">Öteki maçlar gibi</option>{SERIES.map(([n, text]) => <option key={n} value={n}>{text}</option>)}</select></label></div>
    {locked && <p className="hint">Yeni maç uzunluğu yalnızca henüz oynanmamış maçlara işler.</p>}
    <label>Açıklama<textarea name="description" maxLength={1000} defaultValue={cup?.description} /></label></>;
}

type Props = {
  cup: Cup; entries: { id: string; teamId: string; name: string }[]; players: number; teams: { id: string; name: string; members: number }[];
  people: { id: string; name: string }[]; left: number; disputed: number; canReopen: boolean; active: { id: string; name: string }[];
};
/** Yöneticinin bütün işleri tek kutuda. Üstte sıradaki adım, altında gerektiğinde açılan ayarlar. */
export function TournamentAdmin({ cup, entries, players, teams, people, left, disputed, canReopen, active }: Props) {
  const open = cup.status === "registration", enough = entries.length >= MIN_TEAMS && players >= MIN_PLAYERS, plan = enough ? drawPlan(entries.length) : null;
  const hidden = (action: string) => ({ tournamentId: cup.id, do: action }), out = new Set(entries.map((e) => e.teamId)), free = teams.filter((t) => !out.has(t.id)).sort((a, b) => b.members - a.members);
  return <section className="manage" aria-labelledby="yonetim"><div className="manage-head"><div><h2 id="yonetim">Yönetim</h2>
      {open ? plan ? <p>Şimdi başlatırsan <strong>{entries.length} takımla {FROM[plan.start] ?? plan.start}</strong> başlar{plan.byes ? `, kurada çıkan ${plan.byes} takım ilk turu bay geçer` : ""}.</p>
          : <p>Başlamak için en az {MIN_TEAMS} takım ve {MIN_PLAYERS} oyuncu gerekli. Şu an <strong>{entries.length} takım, {players} oyuncu</strong> var.</p>
        : disputed ? <p className="message error">{disputed} maçta itiraz var. Maç kartındaki Yönetici bölümünden karara bağla.</p>
        : left ? <p>{left} maç kaldı.</p> : <p>Bütün maçlar bitti. Turnuvayı bitirince şampiyon ilan edilir.</p>}</div>
      {open ? enough && <ActionForm action={tournamentAction} hidden={hidden("start")} submit="Kurayı çek ve başlat" className="inline" confirm={`${entries.length} takımla kura çekilecek ve kayıt kapanacak. Maç oynanana kadar geri alabilirsin. Başlasın mı?`} />
        : !left && <ActionForm action={tournamentAction} hidden={hidden("finish")} submit="Turnuvayı bitir" className="inline" confirm="Sonuçlar artık değiştirilemeyecek. Devam edilsin mi?" />}</div>
    <div className="manage-tools">
      <details name="yonetim"><summary>Turnuvayı düzenle</summary><ActionForm action={tournamentAction} hidden={hidden("edit")} submit="Değişiklikleri kaydet"><TournamentFields cup={cup} /></ActionForm></details>
      {open && <details name="yonetim"><summary>Takım ekle</summary>{free.length ? <ActionForm action={tournamentAction} hidden={hidden("add")} submit="Turnuvaya ekle"><label>Takım<select name="teamId">{free.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.members}/{TEAM_SIZE} kişi)</option>)}</select><span className="hint">Kaptanın kaydetmesini beklemeden eklersin. LoL hesabı bağlı ilk yedi üye kadroya yazılır. Sınır doluysa kendiliğinden artar.</span></label></ActionForm> : <p className="muted">Kayıtlı olmayan takım kalmadı.</p>}</details>}
      {!open && active.length > 1 && <details name="yonetim"><summary>Takım çekildi</summary><ActionForm action={tournamentAction} hidden={hidden("forfeit")} submit="Takımı çek" tone="danger" confirm="Takım turnuvadan çekilecek, rakibi hükmen tur atlayacak. Bu geri alınamaz. Devam edilsin mi?"><label>Hangi takım?<select name="entryId">{active.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select><span className="hint">Sıradaki rakibi hükmen geçer. Öteki maçlar etkilenmez.</span></label></ActionForm></details>}
      <details name="yonetim"><summary>Yayın ayarları</summary><ActionForm action={tournamentAction} hidden={hidden("broadcast")} submit="Kaydet">
        <label>Kick kanalı<input name="channel" defaultValue={cup.kickChannel} placeholder="kick.com/kanal" /><span className="hint">Boş bırakırsan yayın bölümü görünmez.</span></label>
        <label>Yorumcu<select name="caster" defaultValue={cup.casterId ?? ""}><option value="">Seçilmedi</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><span className="hint">Lobi bilgisini görür, maçı yayına alabilir.</span></label></ActionForm></details>
      {canReopen && <details name="yonetim"><summary>Kurayı geri al</summary><p>Kayıt yeniden açılır, takım ekleyip çıkarabilirsin. Sonra yeni kura çekersin. İlk maç oynanınca bu seçenek kaybolur.</p><ActionForm action={tournamentAction} hidden={hidden("reopen")} submit="Kurayı geri al" confirm="Eşleşmeler silinip kayıt yeniden açılacak. Devam edilsin mi?" /></details>}
      <details name="yonetim"><summary>Turnuvayı iptal et</summary><p>Turnuva geçmişte “iptal edildi” olarak kalır, yeniden açılamaz.</p><ActionForm action={tournamentAction} hidden={hidden("cancel")} submit="İptal et" tone="danger" confirm="Turnuva geri dönüşsüz iptal edilsin mi?" /></details>
    </div></section>;
}
