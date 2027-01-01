import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { PLACEMENT_POINTS } from "@/domain/tournament";

export const metadata: Metadata = { title: "Kurallar ve puanlar" };
export default function Page() {
  return <><PageHead title="Kurallar ve puanlar" art={{ id: "Galio" }} /><div className="wrap"><div className="prose two">
    <h2>Katılım</h2><ul><li>Takımı kaptan kaydeder. Kadroda 5 ana oyuncu ve en fazla 2 yedek olur.</li><li>Kadrodaki herkes Riot hesabını bağlamış olmalı ve maça o hesapla girmeli.</li><li>Bir oyuncu aynı turnuvada tek takımda oynar.</li><li>Katılım ücretsizdir. Bahis ve iddia yasaktır.</li><li>Turnuva en az 4 takım ve 20 oyuncuyla başlar.</li></ul>
    <h2>Lig puanı</h2><table><thead><tr><th>Sonuç</th><th className="num">Kazanan</th><th className="num">Kaybeden</th></tr></thead><tbody><tr><td>Tek oyun veya 2-0</td><td className="num pts">3</td><td className="num pts">0</td></tr><tr><td>2-1</td><td className="num pts">2</td><td className="num pts">1</td></tr></tbody></table>
    <p style={{ marginTop: 12 }}>Puanlar eşitse sırayla eşit takımların kendi aralarındaki puanına, oyun averajına, galibiyet sayısına ve kura sırasına bakılır.</p>
    <h2>Eleme</h2><p>Kaybeden elenir. Takım sayısı 4, 8 veya 16 değilse bazı takımlar ilk turu bay geçer. Lig + playoff turnuvalarında lig birincisi dördüncüyle, ikincisi üçüncüyle eşleşir. Yarı finalde elenen iki takım üçüncülüğü paylaşır.</p>
    <h2>Sezon puanı</h2><table><tbody>{PLACEMENT_POINTS.map((p) => <tr key={p.label}><td>{p.label}</td><td className="num pts">{p.points}</td></tr>)}</tbody></table>
    <p style={{ marginTop: 12 }}>Puan hem takıma hem kadrodaki her oyuncuya yazılır. Yetenek puanı değildir; eşleştirmede kullanılmaz ve resmi derecenin yerini tutmaz.</p>
    <h2>Maç sonucu</h2><ul><li>Maçtan sonra kaptanlardan biri skoru girer, rakip kaptan onaylar.</li><li>İtiraz edilirse iki takım maç sonu ekran görüntüsünü yöneticiye gönderir. Kararı yönetici verir.</li><li>15 dakika geciken takım maçı hükmen kaybedebilir.</li></ul>
    <h2>Yayın</h2><ul><li>Maçlar Kick&apos;te yorumla yayınlanabilir. Yayında takım adın ve Riot ID&apos;n görünür; istemiyorsan maçtan önce yöneticiye yaz.</li><li>Oynadığın maçın yayınını maç sırasında izlemek yasaktır.</li><li>Lobi bilgisini yalnızca iki kadro, yorumcu ve yöneticiler görür. Başkasıyla paylaşma.</li></ul>
    <h2>Davranış</h2><p>Hakaret, ayrımcılık, hile ve başkasının hesabıyla oynamak turnuvadan çıkarılma sebebidir. Riot&apos;un hizmet şartları bütün maçlarda geçerlidir.</p></div></div></>;
}
