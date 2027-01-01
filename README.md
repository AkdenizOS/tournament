# AkdenizOS Turnuva

Akdeniz Üniversitesi'nin League of Legends oyuncuları için oyun arkadaşı bulma, takım ve turnuva sitesi.

- **Riot bağlantısı:** üye Riot ID'sini yazar, hesap hemen bağlanır. Aynı hesabı iki üye isterse gerçek sahibi profil simgesini değiştirerek alır. Riot onayı gelince aynı yerde "Riot ile bağla" çıkar.
- **Oyuncu kartları:** vitrinde seçilen şampiyon ve kostüm (seçilmediyse en çok oynanan), resmi derece ve roller. Riot kostüm sahipliğini paylaşmadığı için seçim üyenin beyanıdır.
- **Oyun bul:** moda ve role göre ilan, istek ve kabul. Kabulden sonra oyuncular birbirini Riot ID ile ekler. Kaptan takımına da oyuncu arayabilir; kabul ettiği kişi kadroya girer.
- **Takımlar:** oyuncu katılma isteği gönderir, kaptan onaylar. Kaptan siteden oyuncu davet edebilir (kabul eden girer) veya WhatsApp'tan davet bağlantısı gönderir (açan kişi istek gönderir). Kadro beş kişi olunca herkesin tek rolü olur. Kaptanlık devredilebilir.
- **İstatistikler:** oyuncu sayfasında bütün şampiyon ustalıkları, son maçlar, KDA ve galibiyet oranı. Riot'tan yarım saatte bir yenilenir.
- **Turnuvalar:** 4 ile 32 arasında her takım sayısıyla eleme; ağaç kayda göre kurulur. Yönetici takım ekler, kurayı geri alır, çekilen takımı düşürür, maç uzunluğunu sürerken değiştirir. Sonucu bir kaptan girer, rakibi onaylar, itirazı yönetici çözer.
- **Yayın:** turnuvanın Kick kanalı, yorumcusu ve canlı maç işareti. Varsayılan kanal `src/domain/kick.ts` içinde.

## Çalıştırma

Node 22 gerekir. Veritabanı kurman gerekmez, yerelde `.data` klasöründeki gömülü Postgres kullanılır. Sitede örnek veri yoktur; giriş için Google, LoL bağlamak için Riot anahtarı ister.

```bash
npm ci
cp .env.example .env   # GOOGLE_* ve RIOT_API_KEY değerlerini yaz
npm run dev            # http://localhost:3000
```

| Komut | İş |
| --- | --- |
| `npm test` | Kural, servis ve giriş testleri |
| `npm run typecheck` | Tip denetimi |
| `npm run db:generate` | `src/db/schema.ts` değişince yeni migration |
| `npm run user -- admin <e-posta>` | Üyeyi yönetici yapar (`member` geri alır) |

Gömülü veritabanını aynı anda tek süreç açabilir: `user` komutundan önce `dev` sunucusunu durdur.

## Giriş

Tek giriş yolu Google'dır. Google hesabı olan herkes katılabilir. İlk girişte görünen adını yazar; yazana kadar üye sayılmaz.

## Yayın

Site Vercel'de, veritabanı Neon'da (Frankfurt). `main` dalına gelen her push siteyi kendiliğinden günceller: önce veritabanı şeması (`drizzle/`), sonra site. Şema değişikliği eski kodla da çalışacak biçimde olmalı; sütun silmeyi ayrı bir push'a bırak.

Vercel'de yalnızca **Production** ortamına tanımlanacak değerler `.env.example` içinde. İlk kurulumdan sonra Google ile giriş yap ve `DATABASE_URL=<adres> npm run user -- admin <e-posta>` çalıştır.

## Riot kuralları ve kararlarımız

Kaynak: [genel politika](https://developer.riotgames.com/policies/general), [portal](https://developer.riotgames.com/docs/portal), [LoL dokümanı](https://developer.riotgames.com/docs/lol). Ocak 2027'de okundu.

| Kural | Sitedeki karşılığı |
| --- | --- |
| Geliştirme anahtarı 24 saatte kapanır. Kişisel anahtar yalnızca küçük, kapalı topluluk içindir. | Oyuncu bilgileri yalnızca üyelere açık. Kayıtta kod istenmez (proje sahibinin kararı); site topluluk dışına duyurulmadan önce production anahtarı gerekir. |
| Riot ile giriş (RSO) ve Tournament API yalnızca production anahtarıyla verilir; başvuruda çalışan prototip beklenir. | Şimdilik Riot ID beyanı, anlaşmazlıkta simge kontrolü ve kaptan onayı var. Simge yöntemi Riot dokümanında geçmiyor; başvuruda belirt, RSO gelince değiştir. |
| MMR/ELO hesaplayan veya resmi derecenin yerine geçen sistem yasak. | Sitede puan sistemi yok. Kura rastgele çekilir. |
| Turnuvada en az 20 katılımcı; kumar yok. | 4 takım ve 20 oyuncu olmadan başlamaz. Katılım ücretsiz. |
| Yasal uyarı görünür olmalı. | Her sayfanın altında. |

### Sırada

1. Riot'a production başvurusu
2. Onaydan sonra RSO başvurusu (kod hazır)
3. Tournament API ile lobi kodu ve sonucun maçtan otomatik alınması

## Riot hesabı nasıl bağlanır?

| Yol | Ne gerekir | Durum |
| --- | --- | --- |
| Riot ID yazmak | Riot API anahtarı (kişisel anahtar yeter) | Varsayılan. Sahiplik kanıtı yok, üyenin beyanı |
| Profil simgesi | Aynı anahtar | Yalnızca hesabı başka bir üye kanıtsız bağlamışsa istenir |
| Riot ile giriş (RSO) | Onaylı production anahtarı, sonra ayrı RSO başvurusu | Kod hazır, `RIOT_RSO_CLIENT_ID` ve `RIOT_RSO_CLIENT_SECRET` girilince açılır. Riot'a karşı denenmedi |
| İstemciye kod yazma (third-party code) | | Riot 7 Mart 2022'de kaldırdı |
| Riot şifresini sormak | | Yapma |

Riot [Aralık 2026 duyurusunda](https://developer.riotgames.com/devrel-update-december-2026.html) dört haneli başvuru birikimi olduğunu, bazı başvuruların 12 ayı aştığını, kişisel ve geliştirme anahtarlarının uçlarında değişiklik yapacağını yazıyor. Başvuruyu erken yap. Değişiklikten `league-v4`, `summoner-v4`, `account-v1` veya `champion-mastery-v4` etkilenirse `src/riot/client.ts` güncellenir.

Başvuru adımları:

1. https://developer.riotgames.com adresine Riot hesabınla gir, "Register Product" ile **Personal** anahtar iste. Açıklamaya kapalı üniversite topluluğu olduğunu ve üyelerin Riot ID'lerini kendilerinin girdiğini yaz.
2. Site yayına çıkınca **Production** başvurusu yap. Çalışan site isterler ve alan adının sende olduğunu bir metin dosyasıyla doğrulatırlar.
3. Onaydan sonra gelen bağlantıyla RSO iste. Dönüş adresi: `https://<alan adı>/riot/donus`.

## Kod düzeni

`src/domain` saf kurallar, `src/services` yetki ve veritabanı işlemleri, `src/actions` form girişleri, `src/riot` Riot istemcisi, `src/app` sayfalar.

Yazı tipleri Alegreya Sans ve Source Sans 3 (OFL, npm üzerinden). Palmiye işareti akdenizos.org'dan. Şampiyon çizimleri Riot'un geliştiriciler için açtığı Data Dragon'dan gelir; Riot ve LoL logosu kullanılmaz, çünkü [Legal Jibber Jabber](https://www.riotgames.com/en/legal) yazılı izin istiyor.
