import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { checkData, checkPublic, readData } from '../scripts/check-data.mjs';

const root = resolve(import.meta.dirname, '..');

// 点検に通る、テスト用の作りもの（本物の問題・出典ではない）
const valid = () => ({
  exams: [
    {
      year: '令和99年',
      session: 2,
      accessed: '2099-01-05',
      sources: [{ title: '試験問題について', url: 'https://example.com/mondai' }],
    },
  ],
  questions: [
    {
      id: 'law-2099-2-01',
      year: '令和99年',
      session: 2,
      subject: 'law',
      no: 1,
      text: '問',
      statements: ['ア', 'イ'],
      choices: ['1つ', '2つ'],
      answer: [2],
    },
  ],
  tags: [{ id: 'law-2099-2-01', field: '設立', topics: ['定款'] }],
  topicLists: [{ subject: 'law', field: '設立', topics: ['総論', '定款'] }],
  explanations: [{ id: 'law-2099-2-01', text: '説明' }],
});

function errorsAfter(change, editorName = '名前') {
  const data = valid();
  change(data);
  return checkData(data, editorName);
}

test('いまのデータは点検に通る', () => {
  assert.deepEqual(checkData(readData(join(root, 'data/extra'))), []);
});

test('正しいデータにはまちがいを出さない', () => {
  assert.deepEqual(errorsAfter(() => {}), []);
  assert.deepEqual(errorsAfter((d) => (d.questions[0].answer = [1, 2])), []);
  assert.deepEqual(errorsAfter((d) => Object.assign(d.questions[0], { answer: [], note: '理由' })), []);
  assert.deepEqual(errorsAfter((d) => (d.topicLists = [])), []); // 論点の一覧はなくてもよい
  assert.deepEqual(errorsAfter((d) => (d.explanations[0] = { id: 'law-2099-2-01', statements: ['い', 'ろ'] })), []); // 解説は、肢ごとだけでもよい
});

const mistakes = [
  ['正解なしなのに理由がない', (d) => (d.questions[0].answer = []), /note に理由/],
  ['正解が選択肢の外', (d) => (d.questions[0].answer = [3]), /1〜2 の番号/],
  ['正解が一覧でない', (d) => (d.questions[0].answer = 2), /一覧にする/],
  ['同じ番号が2つ', (d) => (d.questions[0].answer = [2, 2]), /1〜2 の番号/],
  ['同じ id の問題', (d) => d.questions.push({ ...d.questions[0], no: 2 }), /同じものが2つ/],
  ['同じ回に同じ問題番号', (d) => d.questions.push({ ...d.questions[0], id: 'law-2099-2-02' }), /問題1：同じものが2つ/],
  ['問題番号が抜けている', (d) => d.questions.push({ ...d.questions[0], id: 'law-2099-2-03', no: 3 }), /番号が抜けている/],
  ['exams.json にない回', (d) => (d.questions[0].session = 1), /回がない/],
  ['知らない科目', (d) => (d.questions[0].subject = 'math'), /知らない科目/],
  ['選択肢が足りない', (d) => (d.questions[0].choices = ['1つ']), /選択肢/],
  ['問題文が空', (d) => (d.questions[0].text = ' '), /問題文/],
  ['問題のファイルに分野が混ざっている', (d) => (d.questions[0].field = '設立'), /知らない項目 field/],
  ['知らない分野', (d) => (d.tags[0].field = '設立総論'), /subjects.js にない分野/],
  ['論点がない', (d) => (d.tags[0].topics = []), /論点/],
  ['一覧にない論点', (d) => (d.tags[0].topics = ['定款', '定かん']), /にない論点 定かん/],
  ['ほかの分野の論点', (d) => (d.tags[0].field = '機関'), /topics.json の「機関」にない論点 定款/],
  ['論点の一覧に知らない分野', (d) => (d.topicLists[0].field = '設立総論'), /topics.json 設立総論：subjects.js にない分野/],
  ['論点の一覧に知らない科目', (d) => (d.topicLists[0].subject = 'math'), /topics.json 設立：知らない科目/],
  ['論点の一覧に同じ論点', (d) => d.topicLists[0].topics.push('定款'), /同じ論点が2つ/],
  ['論点の一覧に同じ分野', (d) => d.topicLists.push({ ...d.topicLists[0] }), /topics.json 設立：同じものが2つ/],
  ['論点の一覧が空の分野', (d) => (d.topicLists[0].topics = []), /topics.json 設立：topics（論点）がない/],
  ['問題のないタグ', (d) => (d.tags[0].id = 'law-2099-2-99'), /tags.json.*この id の問題がない/],
  ['問題のない解説', (d) => (d.explanations[0].id = 'law-2099-2-99'), /explanations.json.*この id の問題がない/],
  ['解説の中身がない', (d) => delete d.explanations[0].text, /statements.*text.*を書く/],
  ['全体の解説が空', (d) => (d.explanations[0].text = ' '), /text（全体の解説）が空/],
  ['肢ごとの解説の数が違う', (d) => (d.explanations[0].statements = ['アだけ']), /肢と同じ数/],
  ['出典がない', (d) => delete d.exams[0].sources, /出典/],
  ['出典の URL が https でない', (d) => (d.exams[0].sources[0].url = 'http://example.com'), /出典/],
  ['利用した日がない', (d) => delete d.exams[0].accessed, /accessed/],
];
for (const [name, change, message] of mistakes) {
  test(`まちがいを見つける：${name}`, () => {
    const errors = errorsAfter(change);
    assert.ok(errors.some((error) => message.test(error)), `見つからない：${JSON.stringify(errors)}`);
  });
}

test('まちがいを見つける：本試験の問題があるのに、加工した人の名前が空', () => {
  assert.ok(errorsAfter(() => {}, '').some((error) => /EDITOR_NAME/.test(error)));
});

test('このリポジトリに、本物の分野タグ・解説は入っていない', () => {
  assert.deepEqual(checkPublic(root), []);
});

test('本物の分野タグ・解説が、どこかに混ざったら見つける', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kakomon-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const put = (path, value) => {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), JSON.stringify(value));
  };
  put('data/extra/tags.json', []);
  assert.deepEqual(checkPublic(dir), []);

  put('data/official/tags.json', [{ id: 'law-2099-2-01' }]);
  put('src/explanations.json', [{ id: 'law-2099-2-01' }]);
  put('data/topics.json', [{ subject: 'law', field: '設立', topics: ['定款'] }]);
  put('data/official/memo.json', []);
  const errors = checkPublic(dir);
  assert.equal(errors.length, 4);
  assert.ok(errors.some((e) => /official\/tags.json.*分野タグが 1件/.test(e)));
  assert.ok(errors.some((e) => /src\/explanations.json.*解説が 1件/.test(e)));
  assert.ok(errors.some((e) => /data\/topics.json.*論点の一覧が 1件/.test(e)));
  assert.ok(errors.some((e) => /memo.json/.test(e)));
});

test('暗号のファイルは置けるが、読める形のものや合言葉が混ざったら見つける', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kakomon-'));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, 'data'));
  const errorsWith = (locked) => {
    writeFileSync(join(dir, 'data/locked.json'), JSON.stringify(locked));
    return checkPublic(dir);
  };
  assert.deepEqual(errorsWith({ iv: 'AAAA', data: 'AAAA+/8=' }), []);

  for (const locked of [
    { iv: 'AAAA', data: [{ id: 'law-2099-2-01', field: '設立' }] },
    { iv: 'AAAA', data: '{"tags":[]}' },
    { iv: 'AAAA', data: 'AAAA', tags: [] },
    { iv: 'AAAA' },
  ]) {
    assert.match(errorsWith(locked).join('\n'), /locked.json.*暗号でない/);
  }

  errorsWith({ iv: 'AAAA', data: 'AAAA' });
  writeFileSync(join(dir, 'site_key.txt'), 'test');
  assert.match(checkPublic(dir).join('\n'), /site_key.txt.*合言葉/);
});
