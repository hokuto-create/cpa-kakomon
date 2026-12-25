// 有料版かどうか。課金を入れるときは、このファイルの中身だけを差し替える。
// 今は「出典・設定」の切り替えスイッチで代用している（本物の課金ではない）。

import { readText, writeText } from './storage.js';

const KEY = 'paid-switch';

export async function loadPaid() {
  return (await readText(KEY)) === 'on';
}

export async function savePaid(on) {
  await writeText(KEY, on ? 'on' : 'off');
}
