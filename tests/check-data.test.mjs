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

test('いまのデータには、4科目の問題と共通の資料が入っている', () => {
  const { questions, cases } = readData(join(root, 'data/extra'));
  const count = (id) => questions.filter((q) => q.subject === id).length;
  assert.deepEqual(['law', 'mgmt', 'audit', 'fin'].map(count), [532, 448, 528, 774]);
  assert.ok(cases.length > 0 && cases.every((item) => item.subject === 'fin'));
});

test('正しいデータにはまちがいを出さない', () => {
  assert.deepEqual(errorsAfter(() => {}), []);
  assert.deepEqual(errorsAfter((d) => (d.questions[0].answer = [1, 2])), []);
  assert.deepEqual(errorsAfter((d) => Object.assign(d.questions[0], { answer: [], note: '理由' })), []);
  for (const revised of [{ by: '法改正', now: 'なし' }, { by: '基準の改正', now: '変わる' }, { by: '法改正', now: '1つでない' }]) {
    assert.deepEqual(errorsAfter((d) => (d.questions[0].revised = revised)), []);
  }
  assert.deepEqual(errorsAfter((d) => (d.topicLists = [])), []); // 論点の一覧はなくてもよい
  assert.deepEqual(errorsAfter((d) => (d.explanations[0] = { id: 'law-2099-2-01', statements: ['い', 'ろ'] })), []); // 解説は、肢ごとだけでもよい
});

const mistakes = [
  ['正解なしなのに理由がない', (d) => (d.questions[0].answer = []), /note に理由/],
  ['正解が選択肢の外', (d) => (d.questions[0].answer = [3]), /1〜2 の番号/],
  ['改正を文で書いた', (d) => (d.questions[0].revised = '法改正により、いまの法令ではこの正解は成り立ちません。'), /revised（改正）の by は/],
  ['改正の by が知らないもの', (d) => (d.questions[0].revised = { by: '改正', now: 'なし' }), /revised（改正）の by は/],
  ['改正の now が知らないもの', (d) => (d.questions[0].revised = { by: '法改正', now: '変わった' }), /revised（改正）の by は/],
  ['改正に知らない項目', (d) => (d.questions[0].revised = { by: '法改正', now: 'なし', answer: 3 }), /revised（改正）の by は/],
  ['正解なしの問題に改正', (d) => Object.assign(d.questions[0], { answer: [], note: '理由', revised: { by: '法改正', now: 'なし' } }), /正解なしの問題に revised/],
  ['正解が一覧でない', (d) => (d.questions[0].answer = 2), /一覧にする/],
  ['同じ番号が2つ', (d) => (d.questions[0].answer = [2, 2]), /1〜2 の番号/],
  ['同じ id の問題', (d) => d.questions.push({ ...d.questions[0], no: 2 }), /同じものが2つ/],
  ['同じ回に同じ問題番号', (d) => d.questions.push({ ...d.questions[0], id: 'law-2099-2-02' }), /問題1：同じものが2つ/],
  ['問題番号が抜けている', (d) => d.questions.push({ ...d.questions[0], id: 'law-2099-2-03', no: 3 }), /番号が抜けている/],
  ['exams.json にない回', (d) => (d.questions[0].session = 1), /回がない/],
  ['知らない科目', (d) => (d.questions[0].subject = 'math'), /知らない科目/],
  ['選択肢が足りない', (d) => (d.questions[0].choices = ['1つ']), /選択肢/],
  ['問題文が空', (d) => (d.questions[0].text = ' '), /問題文/],
  ['id と科目が合わない', (d) => (d.questions[0].subject = 'audit'), /id の頭が、科目（audit）と違う/],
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

// ---- 資料・表・選択肢の形 ----

const table = (change = {}) => ({ rows: [['', '金額'], ['売上', '10']], al: 'lr', head: 1, line: 'all', ...change });

// 資料の全部の種類が入った問題と、共通の資料
function withMaterial() {
  const data = valid();
  const exam = { year: '令和99年', session: 2, subject: 'law' };
  data.cases = [
    { id: 'law-2099-2-c02', ...exam, from: 2, to: 4, text: '総合問題', material: [{ p: '資料' }] },
    { id: 'law-2099-2-c03', ...exam, from: 3, to: 4, text: '小さい見出し', material: [{ p: '資料' }], case: 'law-2099-2-c02' },
  ];
  data.questions[0].material = [
    { p: '1．<u>下線</u>と <frac>1|2</frac>', in: 1, hang: 2, end: '（単位：円）' },
    { box: [{ p: '枠の中' }, { row: [{ p: '左' }, table()] }], in: 1 },
    { list: ['A <box>ア</box>', 'B'] },
    table({ line: undefined, h: ['11', '01', '11'], v: ['101', '111'], cap: [['表の題'], ['題', '（単位：円）'], ['左', '', '右']] }),
    { rows: [[{ t: '項目', rs: 2 }, { t: '金額', cs: 2, a: 'c' }], ['当期', '前期']], al: 'lrr' },
  ];
  data.questions[0].statements = ['文章の肢', [{ p: '仕訳の肢' }, table()]];
  data.questions.push(
    { ...exam, id: 'law-2099-2-02', no: 2, text: '問', choices: [['1', ''], ['2', '3']], head: [[{ t: '組合せ', cs: 2 }], ['甲', '乙']], answer: [1], case: 'law-2099-2-c02' },
    { ...exam, id: 'law-2099-2-03', no: 3, text: '問', tail: [{ p: '肢のあと' }], choices: ['10円', '20円'], after: [{ p: '注' }], answer: [1], case: 'law-2099-2-c03' },
    { ...exam, id: 'law-2099-2-04', no: 4, text: '問', choices: ['10円', '20円'], answer: [1], case: 'law-2099-2-c03' },
  );
  return data;
}

test('資料・表・欄に分かれた選択肢・共通の資料の、正しい形にはまちがいを出さない', () => {
  assert.deepEqual(checkData(withMaterial(), '名前'), []);
});

const setTable = (change) => (d) => (d.questions[0].material = [table(change)]);
const setBlock = (block) => (d) => (d.questions[0].material = [block]);
const wrongShapes = [
  ['知らない種類の資料', setBlock({ text: '段落' }), /p・box・row・list・rows のどれか/],
  ['資料の知らない項目', setBlock({ p: '段落', indent: 1 }), /知らない項目 indent/],
  ['空の段落', setBlock({ p: ' ' }), /段落が空/],
  ['空の枠', setBlock({ box: [] }), /中身がない/],
  ['枠の中の空の段落', setBlock({ box: [{ p: '' }] }), /段落が空/],
  ['語群に空のもの', setBlock({ list: ['A', ''] }), /語群に空のもの/],
  ['字下げが数でない', setBlock({ p: '段落', in: '1' }), /in（字下げ）/],
  ['知らない印', setBlock({ p: 'ア<b>イ</b>' }), /印（<u> など）のまちがい/],
  ['閉じていない印', setBlock({ p: 'ア<u>イ' }), /印（<u> など）のまちがい/],
  ['分母のない分数', setBlock({ p: '<frac>1</frac>' }), /<frac>分子\|分母<\/frac>/],
  ['ますの足りない表', setTable({ rows: [['', '金額'], ['売上']] }), /ますの数が、列の数（2）と合わない/],
  ['ますの多い表', setTable({ rows: [['', '金額'], ['売上', '10', '20']] }), /ますの数が、列の数（2）と合わない/],
  ['ますの知らない項目', setTable({ rows: [['', '金額'], ['売上', { t: '10', col: 2 }]] }), /ますは文字列か/],
  ['ますが数', setTable({ rows: [['', '金額'], ['売上', 10]] }), /ますは文字列か/],
  ['揃えの書きまちがい', setTable({ al: 'lx' }), /l・c・r/],
  ['見出しだけの表', setTable({ head: 2 }), /head は、見出しの行の数/],
  ['見出しから中身にまたがるます', setTable({ rows: [[{ t: '', rs: 2 }, '金額'], ['10']] }), /中身の行にまたがっている/],
  ['横の罫線の数が違う', setTable({ line: undefined, h: ['11', '11'] }), /h（横の罫線）/],
  ['縦の罫線の数が違う', setTable({ line: undefined, v: ['11', '11'] }), /v（縦の罫線）/],
  ['罫線を2通りで書く', setTable({ h: ['11', '11', '11'] }), /line は 'all' だけ/],
  ['表の題の書きまちがい', setTable({ cap: ['題'] }), /cap（題）/],
  ['肢のあとの資料が空', (d) => (d.questions[2].tail = []), /law-2099-2-03 tail（資料）：中身がない/],
  ['空の肢', (d) => (d.questions[0].statements[0] = ''), /肢が空/],
  ['肢の中の表のまちがい', (d) => (d.questions[0].statements[1] = [table({ al: 'l' })]), /statements（肢）：ますの数/],
  ['選択肢の欄の数が違う', (d) => (d.questions[1].choices[1] = ['2']), /欄の数がそろっていない/],
  ['選択肢が全部空', (d) => (d.questions[1].choices[0] = ['', '']), /空のものがある/],
  ['選択肢の見出しの列の数が違う', (d) => (d.questions[1].head = [['甲']]), /ますの数が、列の数（2）と合わない/],
  ['欄に分かれていない選択肢の見出し', (d) => (d.questions[2].head = [['甲']]), /head（選択肢の見出し）/],
  ['問題に共通の資料の id がない', (d) => delete d.questions[3].case, /law-2099-2-04：case.*law-2099-2-c03 と書く/],
  ['外の資料の id を書いた問題', (d) => (d.questions[3].case = 'law-2099-2-c02'), /law-2099-2-c03 と書く/],
  ['中の資料に外の資料の id がない', (d) => delete d.cases[1].case, /共通の資料 law-2099-2-c03：case.*law-2099-2-c02 と書く/],
  ['共通の資料がない問題に id', (d) => (d.questions[0].case = 'law-2099-2-c02'), /law-2099-2-01：case.*書かない/],
  ['共通の資料の番号がない', (d) => delete d.cases[0].to, /from と to/],
  ['共通の資料の中身がない', (d) => (d.cases[0].material = []), /共通の資料 law-2099-2-c02 material（資料）：中身がない/],
];
for (const [name, change, message] of wrongShapes) {
  test(`まちがいを見つける：${name}`, () => {
    const data = withMaterial();
    change(data);
    const errors = checkData(data, '名前');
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
