"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <header className="banner plain"><div className="wrap"><div><h1>Bağlantı koptu</h1><p>Sayfa açılırken bir hata oluştu. Tekrar dene, sürerse yöneticilere haber ver.</p></div><button className="button primary" onClick={reset}>Tekrar dene</button></div></header>;
}
