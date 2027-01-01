"use client";
import { useEffect, useState } from "react";
import { pollRiot } from "@/actions";

const EVERY = 10_000;
/** Oyuncu resmi değiştirince kendiliğinden bağlar. Sekme arkadayken sormaz, öne gelince hemen sorar. */
export function IconWatch() {
  const [stopped, setStopped] = useState<string>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined, busy = false, over = false;
    async function check() {
      clearTimeout(timer);
      if (busy || over || document.hidden) return;
      busy = true;
      const result = await pollRiot().catch(() => ({ state: "waiting" as const, message: undefined }));
      busy = false;
      if (over) return;
      if (result.state === "waiting") timer = setTimeout(check, EVERY);
      else { over = true; if (result.state === "stopped") setStopped(result.message); }
    }
    timer = setTimeout(check, 4000);
    document.addEventListener("visibilitychange", check);
    return () => { over = true; clearTimeout(timer); document.removeEventListener("visibilitychange", check); };
  }, []);
  return stopped
    ? <p className="watch stopped" role="status">{stopped}</p>
    : <p className="watch" role="status"><i aria-hidden />Değiştirmeni bekliyoruz. Değişince hesabın kendiliğinden bağlanır.</p>;
}
