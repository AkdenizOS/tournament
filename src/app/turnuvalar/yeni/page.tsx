import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTournament } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { Options, PageHead } from "@/components/ui";
import { FORMATS } from "@/domain/options";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Turnuva oluştur" };
export default async function Page() {
  if ((await requireUser()).role !== "admin") notFound();
  return <><PageHead title="Turnuva oluştur" art={{ id: "Azir" }}>4 takım ve 20 oyuncu kaydolmadan başlatılamaz.</PageHead><div className="wrap"><div style={{ maxWidth: 640 }}>
    <ActionForm action={createTournament} submit="Kaydı aç">
      <label>Turnuva adı<input name="name" minLength={4} maxLength={60} required /></label>
      <div className="pair"><label>Sezon<input name="season" maxLength={30} placeholder="2027 Bahar" required /></label><label>Başlangıç<input name="startsAt" type="datetime-local" required /></label></div>
      <label>Biçim<select name="format" defaultValue="league_playoff"><Options map={FORMATS} /></select><span className="hint">Lig + playoff: herkes birbiriyle oynar, ilk 4 eleme turuna kalır.</span></label>
      <div className="pair"><label>Lig maçı<select name="leagueBestOf"><option value="1">Tek oyun</option><option value="3">3 oyunluk seri</option></select></label><label>Eleme maçı<select name="playoffBestOf" defaultValue="3"><option value="1">Tek oyun</option><option value="3">3 oyunluk seri</option><option value="5">5 oyunluk seri</option></select></label></div>
      <label>En fazla takım<input name="maxTeams" type="number" min={4} max={16} defaultValue={8} required /><span className="hint">Lig aşaması olan turnuvada en fazla 10.</span></label>
      <label>Açıklama<textarea name="description" maxLength={1000} /></label></ActionForm></div></div></>;
}
