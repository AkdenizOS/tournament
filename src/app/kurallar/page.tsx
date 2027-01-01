import type { Metadata } from "next";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Kurallar" };
export default function Page() {
  return <><PageHead title="Kurallar" art={{ id: "Galio" }} /><div className="wrap"><div className="prose two">
    <h2>Katılım</h2><ul><li>Takıma kaptanın onayıyla girilir: takıma istek gönder, kaptanın ilanına katıl ya da davetini kabul et. Davet bağlantısıyla gelen de onay bekler.</li><li>Takımı kaptan kaydeder. Kadroda 5 ana oyuncu ve en fazla 2 yedek olur.</li><li>Kadrodaki herkes Riot hesabını bağlamış olmalı ve maça o hesapla girmeli.</li><li>Bir oyuncu aynı turnuvada tek takımda oynar.</li><li>Katılım ücretsizdir. Bahis ve iddia yasaktır.</li><li>Turnuva en az 4 takım ve 20 oyuncuyla başlar.</li></ul>
    <h2>Eşleşmeler</h2><ul><li>Kura rastgele çekilir. Kazanan üst tura çıkar, kaybeden elenir.</li><li>Eleme, kaydolan takım sayısına göre kurulur: 4 takımda yarı finalden, 8 takımda çeyrek finalden, 16 takımda son 16&apos;dan başlanır.</li><li>Sayı arada kalırsa (örneğin 6 takım) bazı takımlar kurayla ilk turu bay geçer.</li><li>Turnuva sürerken çekilen takımın rakibi hükmen tur atlar.</li><li>Kura, ilk maç oynanana kadar yönetici tarafından yenilenebilir.</li><li>Finali kazanan takım şampiyon olur.</li></ul>
    <h2>Maç sonucu</h2><ul><li>Maçtan sonra kaptanlardan biri skoru girer, rakip kaptan onaylar.</li><li>İtiraz edilirse iki takım maç sonu ekran görüntüsünü yöneticiye gönderir. Kararı yönetici verir.</li><li>15 dakika geciken takım maçı hükmen kaybedebilir.</li></ul>
    <h2>Yayın</h2><ul><li>Maçlar Kick&apos;te yorumla yayınlanabilir. Yayında takım adın ve Riot ID&apos;n görünür; istemiyorsan maçtan önce yöneticiye yaz.</li><li>Oynadığın maçın yayınını maç sırasında izlemek yasaktır.</li><li>Lobi bilgisini yalnızca iki kadro, yorumcu ve yöneticiler görür. Başkasıyla paylaşma.</li></ul>
    <h2>Davranış</h2><p>Hakaret, ayrımcılık, hile ve başkasının hesabıyla oynamak turnuvadan çıkarılma sebebidir. Riot&apos;un hizmet şartları bütün maçlarda geçerlidir.</p></div></div></>;
}
