// 更新の確かめ。ホーム画面のアプリは、古い index.html を持ったままになることがあるので、
// 開いたとき・アプリに戻ったときに、公開中の版（version.json）と、このページの版（<meta name="app-version">）を比べ、
// 違えば ?v=新しい版 を付けた URL で開き直す（キャッシュを使わずに新しいページを読む）。
// 版は vite.config.js の appVersion が入れる。開発中（npm run dev）は版がないので、何もしない
const current = document.querySelector('meta[name="app-version"]')?.content;
const TRIED = 'cpa-kakomon:reload-to'; // 開き直した先の版。開き直しても古いままなら、同じ版へはもう開き直さない

export function watchUpdates() {
  if (!current || !location.protocol.startsWith('http')) return;
  let checking = false;
  const check = () => {
    if (checking || document.visibilityState === 'hidden') return;
    checking = true;
    fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const latest = data?.version;
        if (typeof latest !== 'string' || !latest || latest === current) return;
        try {
          if (sessionStorage.getItem(TRIED) === latest) return;
          sessionStorage.setItem(TRIED, latest);
        } catch {
          return; // 覚えられない端末では、開き直しがくり返さないように、開き直さない
        }
        const url = new URL(location.href);
        url.searchParams.set('v', latest); // 画面（#/…）はそのまま
        location.replace(url.href);
      })
      .catch(() => {}) // つながらないときは、今のまま
      .finally(() => {
        checking = false;
      });
  };
  check();
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', (event) => event.persisted && check());
}
