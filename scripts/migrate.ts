/** Veritabanı şemasını günceller. --yayin: Vercel derlemesi; yalnızca gerçek sitenin derlemesinde çalışır. */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

if (process.argv.includes("--yayin") && process.env.VERCEL_ENV !== "production") {
  console.log("Önizleme derlemesi: veritabanına dokunulmadı.");
} else {
  // Şema işlemleri havuzsuz bağlantı ister.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL gerekli. Yerel gömülü veritabanı açılışta kendini günceller.");
  const pool = new Pool({ connectionString: url, max: 1 });
  try { await migrate(drizzle(pool), { migrationsFolder: "drizzle" }); } finally { await pool.end(); }
  console.log("Şema güncel.");
}
