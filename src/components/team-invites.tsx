import Link from "next/link";
import { inviteAction } from "@/actions";
import type { myInvites } from "@/db/queries";
import { ActionForm } from "./action-form";

export const AnswerInvite = ({ teamId }: { teamId: string }) =>
  <ActionForm action={inviteAction} hidden={{ teamId }} className="inline"><button className="button primary compact" name="do" value="accept">Kabul et</button><button className="button compact" name="do" value="decline">Reddet</button></ActionForm>;
/** Üyenin yanıtlayacağı takım davetleri. */
export function TeamInvites({ items }: { items: Awaited<ReturnType<typeof myInvites>> }) {
  return <section className="panel requests"><h2>Takım davetin var</h2><ul className="list">{items.map((i) => <li key={i.teamId}>
    <div><strong><Link href={`/takimlar/${i.teamId}`}>{i.team}</Link></strong><br /><span className="muted">{i.captain ? `${i.captain} seni takımına çağırıyor.` : "Seni takımına çağırıyor."}</span></div><AnswerInvite teamId={i.teamId} /></li>)}</ul></section>;
}
