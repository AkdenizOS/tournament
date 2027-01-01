/* eslint-disable @next/next/no-img-element -- Riot görselleri Data Dragon'dan doğrudan gelir. */
import { ROLES, label } from "@/domain/options";
import { RoleIcon } from "./icons";

/** Kadrodaki dolu yer: oyuncunun şampiyonunu taşıyan flama. Çizim yoksa rolü görünür. */
export const Seat = ({ name, art, you, role, sub }: { name: string; art: string | null; you?: boolean; role?: string; sub?: string }) =>
  <div className={you ? "slot you" : "slot"}><div className="slot-in">{art ? <img src={art} alt="" width={308} height={560} loading="lazy" /> : role && <RoleIcon role={role} />}<span className="slot-label">{name}{sub && <small>{sub}</small>}</span></div></div>;
export const OpenSeat = ({ role, text = "Boş" }: { role: string; text?: string }) =>
  <div className="slot open"><div className="slot-in"><RoleIcon role={role} /><span className="slot-label">{label(ROLES, role)}<span>{text}</span></span></div></div>;
