import { kickUrl } from "@/domain/kick";
import { KickPlayer } from "./kick-player";

export const FollowKick = ({ channel, primary }: { channel: string; primary?: boolean }) =>
  <a className={primary ? "button primary" : "button"} href={kickUrl(channel)} target="_blank" rel="noreferrer">Kick&apos;te takip et</a>;

export function Broadcast({ channel, caster, live, children }: { channel: string; caster: string | null; live: boolean; children?: React.ReactNode }) {
  return <div className={live ? "broadcast on" : "broadcast"}><KickPlayer channel={channel} label={live ? "Yayını izle" : "Kanalı aç"} />
    <div className="broadcast-info">{live && <p className="live-tag">Canlı yayında</p>}{children}
      <dl className="facts"><dt>Kanal</dt><dd>kick.com/{channel}</dd>{caster && <><dt>Yorumcu</dt><dd>{caster}</dd></>}</dl>
      <FollowKick channel={channel} primary /></div></div>;
}
