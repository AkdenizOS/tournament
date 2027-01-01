# AkdenizOS Turnuva

Next.js App Router + Drizzle + Better Auth. Kurulum: `npm ci`. Yerelde gömülü Postgres kullanır; giriş için Google, LoL bağlamak için Riot anahtarı gerekir. Ayrıntı README'de.

- Bitirmeden: `npm run typecheck`, `npm test`, `npm run build`.
- Arayüz metinleri Türkçe, kısa ve "sen" diliyle.
- Turnuva kuralları `src/domain/tournament.ts` içinde saf fonksiyon olarak kalır. Kural değişirse `/kurallar` sayfasını ve testi de güncelle.
- Yetki kontrolü `src/services` içinde yapılır; arayüzde düğmeyi gizlemek yetmez. Yeni servis kuralı `tests/services.test.ts` ile gelir.
- `src/db/schema.ts` değişince `npm run db:generate`. Birleştirilmiş migration dosyasını düzenleme.
- Turnuva takım sayısına bağlı değildir (4-32): ağaç kayıtlı takıma göre kurulur, yönetim `src/components/tournament-admin.tsx` içindedir. Çekilen takım `entries.withdrawn`; rakibi `walkover` ile geçer.
- MMR/ELO ekleme, 20 oyuncu alt sınırını kaldırma: Riot politikası (README'deki tablo).
- Tasarım: LoL lobisi. İmza öğe ana sayfadaki flama kadro (ortada üyenin kendisi), altında sıradaki adımı gösteren yol (`src/components/path.tsx`). Değerler `src/app/globals.css` başındaki değişkenlerde. Turkuaz yalnızca "boş yer / açık / canlı" için, mavi ve kırmızı yalnızca maç tarafları için. Başlık yazısı rakam için kullanılmaz. Riot/LoL logosu ve Beaufort yazı tipi ekleme (lisans).
- Hareket her zaman açık (proje sahibinin kararı) ama hafif: yalnızca `transform` ve `opacity`. Büyük görsel, gölge, filtre veya onlarca öğe canlandırma. Sürekli dönen animasyon ekleme; tek istisna `.lane`, ekrandan çıkınca durur. Açılış sahnesi (`src/components/intro.tsx`) sekme başına bir kez oynar, dokununca geçilir; 3,3 saniyeyi aşmasın. Sayfa geçişi `PageTransition`, kart-kapak dönüşümü `Morph` (React ViewTransition); yeni animasyon kütüphanesi ekleme.
- Süzgeç tek dokunuştur (`src/components/filters.tsx`), ayrı "Filtrele" düğmesi koyma.
- Tek giriş yolu Google. Sayfalar `getUser`/`requireUser` kullanır: görünen adını onaylamamış kişi (`approved` kapalı) üye değildir. `getVisitor` yalnızca `/giris`, `/katil` ve `/davet` için.
- Riot hesabı beyanla bağlanır (`verifiedAt` boş). Kanıt (simge veya RSO) yalnızca anlaşmazlıkta istenir ve kanıtsız bağı geçersiz kılar. Kanıtlı bağ devralınamaz.
- Rol seçimi `RoleSlots` ile (LoL'deki iki yuvarlak). Kadro beşe ulaşınca herkesin tek rolü olur (`team_members.role`, `setTeamRole`); dolu rol seçilirse yer değiştirilir.
- Takıma yalnızca kaptan onayıyla girilir (Takımlar isteği kaptanın `posts.teamId` dolu ilanı veya siteden gönderdiği kişiye özel davet, `team_invites`). Paylaşılan bağlantı (`/davet/<takım>`) yalnızca istek gönderir; kod veya bağlantıyla doğrudan katılma ekleme.
- Siteye örnek veya uydurma veri ekleme. Riot taklidi yalnızca `tests/fake-riot.ts` içinde.
- `main` dalına push gerçek siteyi günceller ve migration çalıştırır.
- Oyuncu verisi girişsiz sayfalara konmaz.
- Gizli bilgi commit etme; repo herkese açık.
