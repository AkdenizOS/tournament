import type { Metadata } from "next";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Gizlilik" };
export default function Page() {
  return <><PageHead title="Gizlilik">Hangi bilgini tutuyoruz, kim görüyor.</PageHead><div className="wrap"><div className="prose two">
    <h2>Tuttuğumuz bilgiler</h2><ul><li>Hesap: Google&apos;dan gelen e-postan ve sitede seçtiğin ad. Google şifreni görmeyiz; profil fotoğrafını ve Google erişim anahtarını saklamayız.</li><li>Oturum: güvenlik için IP adresin ve tarayıcı bilgin.</li><li>Riot: Riot ID, simge, seviye, dereceler, şampiyon ustalıkların ve son maçlarının sonuçları.</li><li>Senin yazdıkların: roller, tanıtım, ilanlar, istekler ve davetler.</li></ul>
    <h2>Kim neyi görür?</h2><ul><li>E-postanı diğer üyeler göremez.</li><li>Oyuncular listesine ve istatistik sayfasına yalnızca izin verirsen girersin. “Takım arıyorum” dersen de listede görünürsün.</li><li>İlan açarsan, istek gönderirsen veya bir takıma katılırsan Riot bilgilerini ilgili üyeler görür.</li><li>Takım adları ve turnuva sonuçları herkese açıktır.</li></ul>
    <h2>Dış hizmetler</h2><p>Girişi Google yapar. Riot hesabını bağlarken Riot ID&apos;ni Riot Games sunucularında sorgularız. Riot şifreni istemeyiz, göremeyiz. Şampiyon çizimleri ve simgeler Riot&apos;un sunucusundan yüklenir, yani tarayıcın o sunucuya da bağlanır. Kick oynatıcısı ancak sen açınca yüklenir; o zaman tarayıcın Kick&apos;e bağlanır. Reklam ve izleme aracı kullanmayız.</p>
    <h2>Silme</h2><p>Riot bağlantısını ve hesabını profil sayfandan silebilirsin. Silinen hesabın adı geçmiş kadrolarda kalmaz. Devam eden bir turnuvanın kadrosundaysan önce turnuvanın bitmesi gerekir.</p></div></div></>;
}
