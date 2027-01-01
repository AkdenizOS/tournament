import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/google-button";
import { Empty, PageHead } from "@/components/ui";
import { getVisitor, googleLogin } from "@/lib/auth";
import { readInvite } from "@/lib/invite";

export const metadata: Metadata = { title: "Giriş" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const visitor = await getVisitor(), { error } = await searchParams, invite = await readInvite();
  if (visitor) redirect(!visitor.approved ? "/katil" : invite ? `/davet/${invite}` : "/");
  return <><PageHead title="Giriş yap" art={{ id: "Shen" }}>İlk kez geliyorsan da buradan başla.</PageHead><div className="wrap"><div className="narrow stack">
    {error && <p role="alert" className="message error">{error === "access_denied" ? "Google girişinden vazgeçtin." : error === "state_mismatch" ? "Bu giriş yarım kalmış ya da süresi dolmuş. Aşağıdaki düğmeyle yeniden başla." : "Google girişi tamamlanamadı. Tekrar dene."}</p>}
    {googleLogin() ? <GoogleButton invite={invite} /> : <Empty title="Giriş henüz açılmadı">Google ayarları eksik.</Empty>}
    <p className="muted">Devam edince <Link href="/gizlilik">gizlilik açıklaması</Link> geçerli olur.</p></div></div></>;
}
