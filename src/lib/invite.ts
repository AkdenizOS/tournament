import "server-only";
import { cookies } from "next/headers";

/** Davet bağlantısıyla gelen kişi girişten sonra aynı davete döner. Bağlantı takıma sokmaz, yalnızca istek sayfasını açar. */
const NAME = "davet";
/** Yalnızca takım kimliği geçer; başka adrese yönlendirme yapılamaz. */
export const inviteId = (value: unknown) => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value) ? value : null;
export const readInvite = async () => inviteId((await cookies()).get(NAME)?.value);
export async function keepInvite(id: string | null) {
  const jar = await cookies();
  if (id) jar.set(NAME, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 1800, path: "/" });
  else jar.delete(NAME);
}
/** Kaptanın paylaştığı adres. */
export const inviteUrl = (teamId: string) => new URL(`/davet/${teamId}`, process.env.BETTER_AUTH_URL || "http://localhost:3000").href;
