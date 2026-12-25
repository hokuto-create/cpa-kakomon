// 合言葉で開くデータ（data/locked.json）を開く計算。暗号にするのは scripts/lock.mjs。
// 鍵の作り方（SALT・ITERATIONS）を変えると、全端末で合言葉の入れ直しになる。

const SALT = 'cpa-kakomon:site-key:v1';
const ITERATIONS = 600_000; // 合言葉を総当たりで試しにくくするため、わざと重くする

const toBytes = (text) => new TextEncoder().encode(text);
const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

// 大文字・全角・空白・ハイフンの違いは気にしない（「ー」と「−」は、日本語のキーボードで打ったハイフン）
export const normalizePass = (pass) =>
  pass
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-\u2010-\u2015\u2212\u30fc]/g, '');

// 合言葉から鍵を作る
export async function makeKey(pass) {
  const base = await crypto.subtle.importKey('raw', toBytes(normalizePass(pass)), 'PBKDF2', false, ['deriveBits']);
  const how = { name: 'PBKDF2', hash: 'SHA-256', salt: toBytes(SALT), iterations: ITERATIONS };
  return toBase64(new Uint8Array(await crypto.subtle.deriveBits(how, base, 256)));
}

// 鍵で開く。鍵が違えば null
export async function openLocked({ iv, data }, key) {
  const aes = await crypto.subtle.importKey('raw', fromBase64(key), 'AES-GCM', false, ['decrypt']);
  let zipped;
  try {
    zipped = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, aes, fromBase64(data));
  } catch {
    return null;
  }
  return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
