import Link from "next/link";
import { NAV_ICONS } from "./icons";
import { Pending } from "./motion";

type FlagProps = { tag?: string; name?: string; note?: string; on?: boolean; own?: boolean; href?: string };
/** Takım flaması: üstünde kısaltması yazar. on: kadrosu tamam ya da kaydı yapılmış. */
export function TeamFlag({ tag, name, note, on, own, href }: FlagProps) {
  const body = <span className="slot-in"><b>{tag ?? "Boş"}</b>{(name || note) && <span className="slot-label">{name}{note && <small>{note}</small>}</span>}{href && <Pending />}</span>;
  const className = `slot team-flag${tag ? "" : " free"}${on ? " ready" : ""}${own ? " you" : ""}`;
  return href ? <Link href={href} className={className}>{body}</Link> : <div className={className}>{body}</div>;
}
/** Boş eleme ağacı: sekiz takımdan kupaya. Turnuva yokken nasıl ilerlediğini anlatır. */
export function CupRoad() {
  return <div className="road" role="img" aria-label="Sekiz takım çeyrek finalde, dört takım yarı finalde, iki takım finalde oynar; kazanan şampiyon olur.">{[["Çeyrek final", 4], ["Yarı final", 2], ["Final", 1]].map(([name, n]) =>
    <div key={name}><strong>{name}</strong><div className="road-round">{Array.from({ length: n as number }, (_, i) => <span key={i}><i /><i /></span>)}</div></div>)}
    <div className="road-cup"><strong>Şampiyon</strong><div className="road-round">{NAV_ICONS.cup}</div></div></div>;
}
