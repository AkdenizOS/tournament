import { answerTeamRequest } from "@/actions";
import type { incomingTeamRequests } from "@/db/queries";
import { ActionForm } from "./action-form";
import { Identity, Rank, Roles, playerRoles } from "./ui";

/** Kaptanın yanıtlayacağı katılma istekleri. */
export function TeamRequests({ items, showTeam }: { items: Awaited<ReturnType<typeof incomingTeamRequests>>; showTeam?: boolean }) {
  return <section className="panel requests"><h2>Katılmak isteyenler</h2><ul className="list">{items.map((r) => <li key={r.id}>
    <div><Identity riot={r.riot} name={r.name} /><div className="row" style={{ marginTop: 10 }}><Rank riot={r.riot} /><Roles roles={playerRoles(r.profile)} />{showTeam && <span className="muted">{r.team} için</span>}</div></div>
    <ActionForm action={answerTeamRequest} hidden={{ requestId: r.id }} className="inline"><button className="button primary compact" name="answer" value="yes">Takıma al</button><button className="button compact" name="answer" value="no">Reddet</button></ActionForm></li>)}</ul></section>;
}
