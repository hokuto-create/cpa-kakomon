// 公開しないデータ（分野タグ・論点の一覧・解説など）を暗号にして、data/locked.json に書く。
// 公開したサイトでは、合言葉を入れた端末でだけ開ける。
//   npm run lock
// 非公開のリポジトリ cpa-kakomon-data を隣に置いて使う（ほかの場所なら、環境変数 KAKOMON_DATA で指定する）。
// 合言葉は、そのフォルダの site_key.txt（1行）。中身も合言葉も、画面には出さない。

import assert from 'node:assert/strict';
import { createCipheriv, createHmac } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { makeKey, normalizePass, openLocked } from '../src/core/lock.js';
import { checkData, readData } from './check-data.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const NAMES = ['exams', 'questions', 'tags', 'topics', 'explanations'];
const MIN_LENGTH = 10;

const hmac = (key, message) => createHmac('sha256', key).update(message).digest();

// 縮めてから AES-GCM で暗号にする。初期化ベクトルは中身から決める（中身が同じなら、作り直しても同じ暗号になる）
export function lockData(data, keyText) {
  const key = Buffer.from(keyText, 'base64');
  const zipped = gzipSync(JSON.stringify(data), { level: 9 });
  const iv = hmac(hmac(key, 'iv'), zipped).subarray(0, 12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(zipped), cipher.final(), cipher.getAuthTag()]);
  return { iv: iv.toString('base64'), data: body.toString('base64') };
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = resolve(ROOT, process.env.KAKOMON_DATA ?? '../cpa-kakomon-data');
  const errors = checkData(readData(dir));
  if (errors.length > 0) stop(['データにまちがいがあるので、暗号にしません', ...errors].join('\n・'));

  const pass = readFileSync(join(dir, 'site_key.txt'), 'utf8');
  if (normalizePass(pass).length < MIN_LENGTH) stop(`合言葉（site_key.txt）が短すぎます。${MIN_LENGTH}文字以上にしてください`);

  const data = Object.fromEntries(NAMES.map((name) => [name, JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))]));
  const key = await makeKey(pass);
  const locked = lockData(data, key);
  assert.deepEqual(await openLocked(locked, key), data); // 画面と同じ計算で開けることを、書く前に確かめる
  writeFileSync(join(ROOT, 'data/locked.json'), `${JSON.stringify(locked, null, 2)}\n`);
  console.log(`data/locked.json に書きました（分野タグ ${data.tags.length}・解説 ${data.explanations.length}）`);
}
