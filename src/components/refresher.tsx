"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Veri arka planda çekilirken sayfayı birkaç kez tazeler. */
export function Refresher() {
  const router = useRouter();
  useEffect(() => {
    const timers = [2500, 5000, 9000, 15000].map((ms) => setTimeout(() => router.refresh(), ms));
    return () => timers.forEach(clearTimeout);
  }, [router]);
  return null;
}
