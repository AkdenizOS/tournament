import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { abandon, joinCommunity } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { PageHead } from "@/components/ui";
import { getVisitor, inviteCode } from "@/lib/auth";

export const metadata: Metadata = { title: "Kadroya katıl" };
export default async function Page() {
  const visitor = await getVisitor();
  if (!visitor) redirect("/giris");
  if (visitor.approved) redirect("/profil");
  return <><PageHead title="Kadroya katıl" art={{ id: "MissFortune" }}>Bunu bir kez soruyoruz. Sonraki girişlerde Google yeter.</PageHead><div className="wrap"><div className="narrow stack">
    <ActionForm action={joinCommunity} submit="Katıl">
      <label>Görünen adın<input name="name" defaultValue={visitor.name} autoComplete="nickname" minLength={2} maxLength={40} required /><span className="hint">Diğer üyeler bu adı görür. Takma ad da olur.</span></label>
      {inviteCode() && <label>Topluluk kodu<input name="code" autoComplete="off" required /><span className="hint">Kodu AkdenizOS kanallarından alabilirsin.</span></label>}
    </ActionForm>
    <form action={abandon}><button className="link">Vazgeç ve kaydımı sil</button></form></div></div></>;
}
