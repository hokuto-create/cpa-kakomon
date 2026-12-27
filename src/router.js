// 画面の切り替え。URL の # の後ろで表すので、サーバーの設定がいらず、アプリの中でも同じに動く。
//   #/year・#/field・#/record・#/about
//   #/q/（問題の id）/（並び：exam・field・topic・wrong）/（論点）
import { useSyncExternalStore } from 'react';

const HOME = '/year';

export const path = (...parts) => `/${parts.map(encodeURIComponent).join('/')}`;

function read() {
  const state = history.state ?? {};
  try {
    const parts = (location.hash.slice(1) || HOME).split('/').filter(Boolean).map(decodeURIComponent);
    return { parts, state };
  } catch {
    return { parts: ['year'], state }; // 読めない URL は最初の画面へ
  }
}

let current = read();
const listeners = new Set();

function update() {
  current = read();
  for (const listener of listeners) listener();
}

// 戻ったときの位置は自分で合わせる（App.jsx）
history.scrollRestoration = 'manual';
window.addEventListener('popstate', update);
window.addEventListener('hashchange', update);

export function useRoute() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

// 新しい画面へ進む（「戻る」で今の画面の同じ位置に戻れる）。from は、どの画面から来たか
export function navigate(to, state = {}) {
  if (location.hash === `#${to}`) return redirect(to); // 今いる画面をもう一度押したときは、上に戻るだけ
  history.replaceState({ ...history.state, y: window.scrollY }, '');
  history.pushState({ ...state, from: current.parts[0] }, '', `#${to}`);
  update();
}

// 今の画面と入れ替える（「次の問題」など。「戻る」を押すと、1問ずつではなく一覧に戻る）
export function redirect(to) {
  history.replaceState({ ...history.state, y: 0 }, '', `#${to}`);
  update();
}

// 今の画面に重ねて出す面（共通の資料）を開く。「戻る」で閉じる
export function openSheet() {
  const state = { ...history.state, y: window.scrollY };
  history.replaceState(state, '');
  history.pushState({ ...state, sheet: true }, '');
  update();
}

export const closeSheet = () => history.back();

// 前の画面へ。URL を直接開いたときは前の画面がないので、fallback へ
export function goBack(fallback) {
  if (history.state?.from) history.back();
  else redirect(fallback);
}
