import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lockData } from '../scripts/lock.mjs';
import { makeKey, normalizePass, openLocked } from '../src/core/lock.js';

// テスト用の作りもの（本物の分野タグ・合言葉ではない）
const PASS = 'test-pass-word';
const DATA = { tags: [{ id: 'law-2099-2-01', field: '設立', topics: ['定款'] }], topics: [] };

test('合言葉は、大文字・全角・空白・ハイフンが違っても同じに読む', () => {
  for (const pass of ['testpassword', 'Test-Pass-Word', ' test pass word\n', 'ｔｅｓｔ－ｐａｓｓ－ｗｏｒｄ', 'testーpass−word', 'TEST—PASS‐WORD']) {
    assert.equal(normalizePass(pass), 'testpassword', pass);
  }
  assert.notEqual(normalizePass('test-pass-ward'), 'testpassword');
});

test('正しい合言葉でだけ開ける', async () => {
  const key = await makeKey(PASS);
  const locked = lockData(DATA, key);
  assert.deepEqual(await openLocked(locked, key), DATA);
  assert.deepEqual(await openLocked(locked, await makeKey('ＴＥＳＴ pass word')), DATA);
  assert.equal(await openLocked(locked, await makeKey('test-pass-ward')), null);
});

test('暗号には中身が読める形で残らず、書きかえられたら開かない', async () => {
  const key = await makeKey(PASS);
  const locked = lockData(DATA, key);
  assert.deepEqual(Object.keys(locked), ['iv', 'data']);
  const raw = Buffer.from(locked.data, 'base64');
  assert.ok(!raw.includes('law-2099') && !raw.includes('設立'));

  raw[3] ^= 1;
  assert.equal(await openLocked({ ...locked, data: raw.toString('base64') }, key), null);
});

test('中身が同じなら同じ暗号、違えば初期化ベクトルも違う', async () => {
  const key = await makeKey(PASS);
  assert.deepEqual(lockData(DATA, key), lockData(structuredClone(DATA), key));
  assert.notEqual(lockData(DATA, key).iv, lockData({ ...DATA, topics: ['定款'] }, key).iv);
});
