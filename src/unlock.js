// 合言葉で開くデータ。公開しているのは暗号（data/locked.json）だけで、合言葉を入れた端末でだけ中身になる。
// 端末には合言葉ではなく鍵を覚えるので、合言葉を入れるのは端末ごとに1回だけ。

import locked from '../data/locked.json';
import { makeKey, openLocked } from './core/lock.js';
import { readText, writeText } from './platform/storage.js';

const KEY = 'data-key';

// 覚えた鍵で開く。まだ覚えていないか、合言葉が変わって開けなければ null
export async function openSaved() {
  const key = await readText(KEY);
  return key ? openLocked(locked, key) : null;
}

// 合言葉で開いて、鍵を覚える。合言葉が違えば null
export async function openWith(pass) {
  const key = await makeKey(pass);
  const data = await openLocked(locked, key);
  if (data) writeText(KEY, key).catch(() => {}); // 覚えられない端末でも、閉じるまでは使える
  return data;
}

export async function forgetKey() {
  await writeText(KEY, '');
}
