import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { authorizeUrl, getRso } from "@/riot/rso";

export async function GET() {
  await requireUser();
  const rso = getRso();
  if (!rso) redirect("/profil");
  const state = crypto.randomUUID();
  (await cookies()).set("riot_state", state, { httpOnly: true, sameSite: "lax", secure: rso.redirectUri.startsWith("https:"), path: "/riot", maxAge: 600 });
  redirect(authorizeUrl(rso, state));
}
