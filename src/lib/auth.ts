import "server-only";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { createAuth } from "./auth-config";

const production = process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "1";
function required(name: string, fallback: string) {
  const value = process.env[name];
  if (!value && production) throw new Error(`Yayında ${name} zorunlu.`);
  return value || fallback;
}
/** Boş dize: yerelde kod istenmez. */
export const inviteCode = () => required("INVITE_CODE", "");
export const googleLogin = () => !!required("GOOGLE_CLIENT_ID", "") && !!required("GOOGLE_CLIENT_SECRET", "");

let instance: Promise<ReturnType<typeof createAuth>> | undefined;
/** HTTP'ye açık tek uç Google dönüşüdür (api/auth/callback/google); gerisi sunucu eylemlerinden geçer. */
export const getAuth = () => (instance ??= getDb().then((db) => createAuth(db, {
  baseURL: required("BETTER_AUTH_URL", "http://localhost:3000"),
  secret: required("BETTER_AUTH_SECRET", "yalnizca-yerel-gelistirme-icin-gizli-anahtar"),
  google: googleLogin() ? { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } : undefined,
  plugins: [nextCookies()],
})).catch((e) => { instance = undefined; throw e; }));

/** Oturumu olan herkes, topluluk kodunu henüz yazmamış olsa da. Yalnızca /katil ve giriş sayfaları kullanır. */
export const getVisitor = cache(async () => {
  const session = await (await getAuth()).api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, name: session.user.name, role: session.user.role ?? "member", approved: !!session.user.approved } : null;
});
/** Yalnızca onaylı üye. */
export const getUser = cache(async () => {
  const visitor = await getVisitor();
  return visitor?.approved ? visitor : null;
});
export async function requireUser() {
  const visitor = await getVisitor();
  if (!visitor) redirect("/giris");
  if (!visitor.approved) redirect("/katil");
  return visitor;
}
