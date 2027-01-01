import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { mkdirSync } from "node:fs";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** DATABASE_URL varsa Postgres, yoksa .data klasöründeki gömülü veritabanı. */
export async function openDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ drizzle }, { Pool }] = await Promise.all([import("drizzle-orm/node-postgres"), import("pg")]);
    const pool = new Pool({ connectionString: url, max: 5 });
    return { db: drizzle(pool, { schema }) as unknown as Db, close: () => pool.end() };
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "1") {
    throw new Error("Yayında DATABASE_URL zorunlu.");
  }
  mkdirSync(".data", { recursive: true });
  return openPglite(".data/pg");
}

/** Yol verilmezse bellekte açılır (testler). Şema her açılışta güncellenir. */
export async function openPglite(path?: string) {
  const [{ drizzle }, { PGlite }, { migrate }] = await Promise.all([
    import("drizzle-orm/pglite"), import("@electric-sql/pglite"), import("drizzle-orm/pglite/migrator"),
  ]);
  const client = new PGlite(path);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { db: db as unknown as Db, close: () => client.close() };
}

const store = globalThis as typeof globalThis & { __db?: Promise<{ db: Db }> };
export async function getDb(): Promise<Db> {
  store.__db ??= openDb().catch((error) => { store.__db = undefined; throw error; });
  return (await store.__db).db;
}
