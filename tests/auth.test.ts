import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { type Db, openPglite } from "@/db";
import { account, user } from "@/db/schema";
import { createAuth } from "@/lib/auth-config";
import { approve } from "@/services/members";

let db: Db, close: () => Promise<void>;
const base = "https://site.test";
beforeAll(async () => { ({ db, close } = await openPglite()); });
afterAll(() => close());
afterEach(() => vi.unstubAllGlobals());
const make = () => createAuth(db, { baseURL: base, secret: "test-".repeat(8), google: { clientId: "istemci", clientSecret: "gizli" } });
const cookies = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

/** Google'ın jeton yanıtını taklit ederek girişi baştan sona yürütür. */
async function login(auth: ReturnType<typeof make>, email: string, extra: Record<string, string> = {}) {
  const start = await auth.api.signInSocial({ body: { provider: "google", callbackURL: "/giris", errorCallbackURL: "/giris" }, asResponse: true });
  expect(start.headers.getSetCookie().find((c) => c.includes("state="))).toContain("Max-Age=600");
  const url = new URL((await start.json() as { url: string }).url);
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const idToken = `${part({ alg: "RS256" })}.${part({ iss: "https://accounts.google.com", aud: "istemci", sub: `g-${email}`, email, email_verified: true, name: "Gerçek Ad", picture: "https://foto.test/x", iat: now, exp: now + 3600 })}.imza`;
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ access_token: "gizli-jeton", id_token: idToken, token_type: "Bearer", expires_in: 3600 })));
  const query = new URLSearchParams({ code: "kod", state: url.searchParams.get("state")!, ...extra });
  const back = await auth.handler(new Request(`${base}/api/auth/callback/google?${query}`, { headers: { cookie: cookies(start) } }));
  return { url, back };
}

it("Google ile ilk giriş üye adayı açar, jeton ve fotoğraf saklamaz; kod yazılınca üye olur", async () => {
  const auth = make(), { url, back } = await login(auth, "a@gmail.test");
  expect(url.origin).toBe("https://accounts.google.com");
  expect(url.searchParams.get("redirect_uri")).toBe(`${base}/api/auth/callback/google`);
  expect(back.headers.get("location")).toMatch(/\/giris$/);
  const session = await auth.api.getSession({ headers: new Headers({ cookie: cookies(back) }) });
  expect(session?.user).toMatchObject({ email: "a@gmail.test", approved: false, role: "member" });
  const id = session!.user.id;
  expect((await db.select().from(user).where(eq(user.id, id)))[0]!.image).toBeNull();
  expect((await db.select().from(account).where(eq(account.userId, id)))[0]).toMatchObject({ providerId: "google", accessToken: null, refreshToken: null, idToken: null });
  await expect(approve(db, id, "Takma", "yanlis", "palmiye")).rejects.toThrow("kodu yanlış");
  await approve(db, id, "Takma", " palmiye ", "palmiye");
  const again = await login(auth, "a@gmail.test");
  const second = await auth.api.getSession({ headers: new Headers({ cookie: cookies(again.back) }) });
  expect(second?.user).toMatchObject({ id, name: "Takma", approved: true });
  expect((await db.select().from(account).where(eq(account.userId, id)))[0]).toMatchObject({ accessToken: null, idToken: null });
});

it("sahte dönüşü ve şifreli girişi reddeder", async () => {
  const auth = make(), { back } = await login(auth, "b@gmail.test", { state: "baska" });
  expect(back.headers.get("location")).toContain("/giris?error=");
  expect(await db.select().from(user).where(eq(user.email, "b@gmail.test"))).toHaveLength(0);
  await expect(auth.api.signUpEmail({ body: { name: "x", email: "c@x.test", password: "uzun-sifre-123" } })).rejects.toThrow();
});
