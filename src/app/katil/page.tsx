import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { abandon, joinCommunity } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { PageHead } from "@/components/ui";
import { getVisitor } from "@/lib/auth";
import { inviteId } from "@/lib/invite";

export const metadata: Metadata = { title: "Kadroya katıl" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const visitor = await getVisitor(), invite = inviteId((await searchParams).davet);
  if (!visitor) redirect("/giris");
  if (visitor.approved) redirect("/profil");
  return <><PageHead title="Kadroya katıl" art={{ id: "MissFortune" }}>Bunu bir kez soruyoruz. Sonraki girişlerde Google yeter.</PageHead><div className="wrap"><div className="narrow stack">
    <ActionForm action={joinCommunity} submit="Katıl" hidden={invite ? { davet: invite } : undefined}>
      <label>Görünen adın<input name="name" defaultValue={visitor.name} autoComplete="nickname" minLength={2} maxLength={40} required /><span className="hint">Diğer üyeler bu adı görür. Takma ad da olur.</span></label>
    </ActionForm>
    <form action={abandon}><button className="link">Vazgeç ve kaydımı sil</button></form></div></div></>;
}
