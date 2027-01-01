import "@fontsource/alegreya-sans/latin-800-italic.css";
import "@fontsource/alegreya-sans/latin-ext-800-italic.css";
import "@fontsource-variable/source-sans-3/wght.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { preconnect } from "react-dom";
import { Face } from "@/components/ui";
import { Intro } from "@/components/intro";
import { PageTransition, Tilt } from "@/components/motion";
import { Nav } from "@/components/nav";
import { getDb } from "@/db";
import { countTeamRequests, getPerson, liveMatch } from "@/db/queries";
import { getUser } from "@/lib/auth";
import "./globals.css";

/** Her sayfa oturuma ve veritabanına bakar; derlemede üretilecek sayfa yok. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#010a13", viewportFit: "cover" };
export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000"),
  title: { default: "AkdenizOS LoL", template: "%s · AkdenizOS LoL" },
  description: "Akdeniz Üniversitesi'nin League of Legends oyuncuları burada. Takım arkadaşını bul, 5v5 turnuvaya gir.",
  openGraph: { siteName: "AkdenizOS LoL", locale: "tr_TR", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  preconnect("https://ddragon.leagueoflegends.com");
  const user = await getUser(), db = await getDb();
  const [live, waiting, me] = await Promise.all([liveMatch(db), user ? countTeamRequests(db, user.id) : 0, user ? getPerson(db, user.id) : undefined]);
  return (
    <html lang="tr" suppressHydrationWarning>
      <body>
        <Intro />
        <a className="skip" href="#icerik">İçeriğe geç</a>
        <header className="top"><div className="wrap">
          <Link href="/" className="brand"><span aria-hidden />AkdenizOS <b>LoL</b></Link>
          <Nav teamRequests={waiting} live={!!live} />
          {live && <Link href={`/turnuvalar/${live.tournamentId}`} className="live-tag on-air">Canlı</Link>}
          <div className="who">{user ? <Link href={`/oyuncular/${user.id}`}><Face championId={me?.riot && (me.profile?.showcaseChampion ?? me.riot.masteries[0]?.championId)} name={user.name} /><span>{user.name}</span></Link> : <Link href="/giris" className="button primary compact">Giriş yap</Link>}</div>
        </div></header>
        <main id="icerik"><PageTransition>{children}</PageTransition></main><Tilt />
        <footer className="foot"><div className="wrap">
          <nav aria-label="Alt gezinme"><Link href="/kurallar">Kurallar</Link><Link href="/gizlilik">Gizlilik</Link></nav>
          <p lang="en">AkdenizOS LoL isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>
        </div></footer>
      </body>
    </html>
  );
}
