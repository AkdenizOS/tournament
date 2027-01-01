import Link from "next/link";
import { TEAM_SIZE } from "@/domain/tournament";
import { Pending } from "./motion";

type Step = { title: string; text: string; href: string; done: boolean };
/** Üyeliğin başından turnuvaya kadar sıradaki adım. Hepsi bitince null. */
export function memberPath({ user, riot, team, entered, cup }: { user: boolean; riot: boolean; team?: { id: string; members: number; captain: boolean }; entered: boolean; cup?: string }): Step[] | null {
  const steps: Step[] = [
    { title: "LoL hesabını bağla", text: "Riot ID'ni yaz, şifre yok.", href: user ? "/profil" : "/giris", done: riot },
    { title: "Takıma gir", text: "İstek gönder ya da takım kur.", href: "/takimlar", done: !!team },
    { title: "Beş kişi ol", text: team ? `Kadroda ${team.members} kişi var.` : "Boş roller için ilan aç.", href: !team ? "/takimlar" : team.captain ? `/ilanlar?takim=${team.id}#ilan-ac` : `/takimlar/${team.id}`, done: !!team && team.members >= TEAM_SIZE },
    { title: "Turnuvaya katıl", text: cup ? "Kaydı kaptan yapar." : "Kayıt açılınca burada görürsün.", href: cup ? `/turnuvalar/${cup}` : "/turnuvalar", done: entered },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
export function Path({ steps }: { steps: Step[] }) {
  const next = steps.findIndex((s) => !s.done);
  return <ol className="path" style={{ "--done": next / (steps.length - 1) } as React.CSSProperties}>{steps.map((s, i) =>
    <li key={s.title} className={s.done ? "done" : i === next ? "next" : undefined} aria-current={i === next ? "step" : undefined}><Link href={s.href}><i aria-hidden>{s.done ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg> : i + 1}</i><strong>{s.title}</strong><span>{s.done ? "Tamam" : s.text}</span><Pending /></Link></li>)}</ol>;
}
