import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { getRiotClient } from "@/riot/client";
import { getRso, identify } from "@/riot/rso";
import { linkVerified } from "@/services/riot-link";

export async function GET(request: NextRequest) {
  const user = await requireUser(), jar = await cookies(), q = request.nextUrl.searchParams;
  const rso = getRso(), client = getRiotClient(), expected = jar.get("riot_state")?.value;
  jar.delete({ name: "riot_state", path: "/riot" });
  let message = "Riot hesabın bağlandı.", ok = true;
  try {
    const code = q.get("code");
    if (!rso || !client || !code || !expected || q.get("state") !== expected) throw new UserError("Riot girişi yarıda kaldı. Tekrar dene.");
    await linkVerified(await getDb(), client, user.id, await identify(rso, code));
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    [message, ok] = [error.message, false];
  }
  jar.set("riot_sonuc", JSON.stringify({ ok, message }), { httpOnly: true, sameSite: "lax", path: "/profil", maxAge: 20 });
  redirect("/profil");
}
