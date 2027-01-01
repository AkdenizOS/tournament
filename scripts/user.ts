/** Yönetici işleri: npm run user -- admin|member <e-posta>. Gömülü veritabanında önce sunucuyu durdur. */
import { eq } from "drizzle-orm";
import { openDb } from "@/db";
import { user } from "@/db/schema";

const [command, email] = process.argv.slice(2);
if (!email || !["admin", "member"].includes(command ?? "")) throw new Error("Kullanım: npm run user -- admin|member <e-posta>");
const { db, close } = await openDb();
try {
  const [found] = await db.select().from(user).where(eq(user.email, email.toLowerCase()));
  if (!found) throw new Error("Bu e-postayla üye yok.");
  await db.update(user).set({ role: command! }).where(eq(user.id, found.id));
  console.log(`${found.name} artık ${command}.`);
} finally { await close(); }
