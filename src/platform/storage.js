// 端末内の保存。アプリ（Capacitor）にするときは、このファイルの中身だけを差し替える
// （アプリの中の localStorage は端末の空きが減ると消されることがあるので、@capacitor/preferences などにする）。
// 差し替えやすいように、いまから非同期の形にしてある。

// GitHub Pages では、同じアカウントのほかのサイトと保存場所が共通なので、名前の頭で分ける
const PREFIX = 'cpa-kakomon:';

export async function readText(key) {
  return localStorage.getItem(PREFIX + key);
}

export async function writeText(key, text) {
  localStorage.setItem(PREFIX + key, text);
}

// 「記録」の画面に出す注意。保存場所によって変わるので、ここに置く
export const STORAGE_NOTE =
  '記録はこの端末の中だけに保存します。Safari では、しばらく開かないと消えることがあります。ホーム画面に追加して使うと防げます。';
