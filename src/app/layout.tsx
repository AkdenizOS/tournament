import "@fontsource/alegreya-sans/latin-800-italic.css";
import "@fontsource/alegreya-sans/latin-ext-800-italic.css";
import "@fontsource-variable/source-sans-3/wght.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Face } from "@/components/ui";
import { Nav } from "@/components/nav";
import { getDb } from "@/db";
import { countTeamRequests, getPerson, liveMatch } from "@/db/queries";
import { KICK_CHANNEL, kickUrl } from "@/domain/kick";
import { getUser } from "@/lib/auth";
import "./globals.css";

/** Her sayfa oturuma ve veritabanına bakar; derlemede üretilecek sayfa yok. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#010a13", viewportFit: "cover" };
export const metadata: Metadata = {
  title: { default: "AkdenizOS LoL", template: "%s · AkdenizOS LoL" },
  description: "Akdeniz Üniversitesi'nin League of Legends oyuncuları: takım arkadaşı, 5v5 turnuva ve sezon sıralaması.",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getUser(), db = await getDb();
  const [live, waiting, me] = await Promise.all([liveMatch(db), user ? countTeamRequests(db, user.id) : 0, user ? getPerson(db, user.id) : undefined]);
  return (
    <html lang="tr">
      <body>
        <a className="skip" href="#icerik">İçeriğe geç</a>
        <header className="top"><div className="wrap">
          <Link href="/" className="brand"><span aria-hidden />AkdenizOS <b>LoL</b></Link>
          <Nav teamRequests={waiting} live={!!live} />
          {live && <Link href={`/turnuvalar/${live.tournamentId}`} className="live-tag on-air">Canlı</Link>}
          <div className="who">{user ? <Link href={`/oyuncular/${user.id}`}><Face championId={me?.riot && (me.profile?.showcaseChampion ?? me.riot.masteries[0]?.championId)} name={user.name} /><span>{user.name}</span></Link> : <Link href="/giris" className="button primary compact">Giriş yap</Link>}</div>
        </div></header>
        <main id="icerik">{children}</main>
        <footer className="foot"><div className="wrap">
          <nav aria-label="Alt gezinme"><Link href="/kurallar">Kurallar ve puanlar</Link><Link href="/gizlilik">Gizlilik</Link><a href="https://github.com/AkdenizOS/tournament">GitHub</a><a href={kickUrl(KICK_CHANNEL)}>Kick</a><a href="https://akdenizos.org">akdenizos.org</a></nav>
          <p lang="en">AkdenizOS LoL isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>
        </div></footer>
      </body>
    </html>
  );
}
