import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTournament } from "@/actions";
import { ActionForm } from "@/components/action-form";
import { TournamentFields } from "@/components/tournament-admin";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Turnuva oluştur" };
export default async function Page() {
  if ((await requireUser()).role !== "admin") notFound();
  return <><PageHead title="Turnuva oluştur" art={{ id: "Azir" }}>Kaç takım geleceğini bilmen gerekmez. En az 4 takım ve 20 oyuncuyla başlar, her şeyi sonradan değiştirebilirsin.</PageHead><div className="wrap"><div style={{ maxWidth: 640 }}>
    <ActionForm action={createTournament} submit="Kaydı aç">
      <TournamentFields /></ActionForm></div></div></>;
}
