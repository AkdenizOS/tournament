import { type BetterAuthPlugin, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { Db } from "@/db";
import * as schema from "@/db/schema";

type Options = { baseURL: string; secret: string; google?: { clientId: string; clientSecret: string }; plugins?: BetterAuthPlugin[] };
/** Google jetonu sonradan kullanılmıyor, bu yüzden hiç saklanmaz. */
const withoutTokens = { accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null };

export const createAuth = (db: Db, { baseURL, secret, google, plugins = [] }: Options) => betterAuth({
  baseURL, secret, plugins,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: google ? { google: { ...google, prompt: "select_account" } } : {},
  user: { additionalFields: {
    role: { type: "string", defaultValue: "member", input: false },
    approved: { type: "boolean", defaultValue: false, input: false },
  } },
  databaseHooks: {
    user: { create: { before: async (user) => ({ data: { ...user, image: null } }) } },
    account: {
      create: { before: async (account) => ({ data: { ...account, ...withoutTokens } }) },
      update: { before: async (account) => ({ data: { ...account, ...withoutTokens } }) },
    },
  },
  // Google sayfasında oyalanana da yetsin; sunucudaki kayıt da 10 dakika geçerli.
  advanced: { cookies: { state: { attributes: { maxAge: 600 } } } },
  onAPIError: { errorURL: `${baseURL}/giris` },
});
