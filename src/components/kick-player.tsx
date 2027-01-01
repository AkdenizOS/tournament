"use client";
import { useState } from "react";

/** Oynatıcı ancak istenince yüklenir: sayfayı yormaz, istemeyen Kick'e bağlanmaz. */
export function KickPlayer({ channel, label }: { channel: string; label: string }) {
  const [open, setOpen] = useState(false);
  return <div className="kick-player">{open
    ? <iframe src={`https://player.kick.com/${channel}?autoplay=true`} title={`${channel} Kick yayını`} allow="autoplay; fullscreen" allowFullScreen />
    : <button type="button" onClick={() => setOpen(true)}><svg viewBox="0 0 48 48" aria-hidden fill="currentColor"><path d="M14 8l26 16-26 16z" /></svg>{label}</button>}</div>;
}
