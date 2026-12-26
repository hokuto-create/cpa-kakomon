import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bodyWords,
  clean,
  parseAnswerPage,
  parseAnswers,
  parseQuestions,
  readTitle,
  toLines,
  westernYear,
} from '../scripts/import-exam.mjs';

// 冊子と正解の表の形をまねた、テスト用の作りもの（本物の問題・正解ではない）
const sitting = '令和99年第Ⅱ回';
const page = (...texts) => texts.map((text) => [{ text }]);

function booklet(change = {}) {
  const pages = [page('試験問題', '問題に関する質問には，応じません。'), page('令和 99 年第Ⅱ回短答式企業法', 'M4― 2')];
  for (let no = 1; no <= 20; no += 1) {
    const lines = [
      '令和 99 年第Ⅱ回短答式企業法',
      `問題${no} 次のうち，正しいものを`,
      '選びなさい。（５点）',
      'ア．一つ目。',
      'イ．二つ目は',
      '長い。',
      'ウ．三つ目。',
      'エ．四つ目',
      '1．アイ 2．アウ 3．アエ 4．イウ 5．イエ 6．ウエ',
      `${no} M4― ${no + 4}`,
    ];
    pages.push(page(...(change[no]?.(lines) ?? lines)));
  }
  return pages;
}

test('取り込み：字の間の空白と見えない文字を取り、数字・句点・波線をそろえる', () => {
  assert.equal(clean(' 10 分の\t１　以上\u0007｡'), '10分の1以上。');
  assert.equal(clean('ア〜エ'), 'ア～エ');
});

test('取り込み：題から回を読む。書き方が違っても同じ回になる', () => {
  const read = (title) => readTitle(title)?.sitting;
  assert.equal(read('令和８年公認会計士試験第Ⅱ回短答式試験の試験問題及び答案用紙について'), '令和8年第Ⅱ回');
  assert.equal(read('平成26年公認会計士試験第 I 回短答式試験の合格発表について'), '平成26年第Ⅰ回');
  assert.equal(read('平成27年公認会計士試験第 II 回短答式試験の合格発表について'), '平成27年第Ⅱ回');
  assert.equal(read('平成31年公認会計士試験第Ｉ回短答式試験の合格発表について'), '平成31年第Ⅰ回');
  assert.equal(read('令和２年公認会計士試験第２回短答式試験の試験問題及び答案用紙について'), '令和2年第Ⅱ回');
  assert.equal(read('３．平成25年公認会計士試験第Ⅰ回短答式試験の正解、満点及び配点'), '平成25年第Ⅰ回');
  assert.equal(read('令和８年公認会計士試験論文式試験の試験問題について'), undefined);
  // 1回だけの年は、題に回の番号がない
  assert.deepEqual(readTitle('令和３年公認会計士試験短答式試験の合格発表について'), {
    year: '令和3年',
    session: 1,
    name: '短答式',
    sitting: '令和3年',
  });
});

test('取り込み：年度の西暦', () => {
  assert.deepEqual(['平成25年', '平成31年', '令和2年', '令和8年'].map(westernYear), [2013, 2019, 2020, 2026]);
});

test('取り込み：紙の端に入っている回の名前を、本文に混ぜない', () => {
  const words = [
    { x: 40, y: 320, text: '平成' }, // 左のページの柱
    { x: 82, y: 94, text: '問題3' },
    { x: 550, y: 330, text: '回短答式企業法' }, // 右のページの柱
    { x: 78, y: 788, text: '平成99年第Ⅰ回短答式企業法' },
    { x: 53, y: 21, text: '※直しの知らせ' },
  ];
  assert.deepEqual(bodyWords({ width: 595.276, words }).map(({ text }) => text), ['問題3']);
  assert.equal(bodyWords({ width: 685.98, words }).length, 5); // A4 でない冊子は位置が違い、柱もない
});

test('取り込み：高さが少しずれた語も、同じ行として左から並べる', () => {
  const words = [
    { x: 200, y: 100, text: '「開示」に関する' },
    { x: 40, y: 101.5, text: '問題20' },
    { x: 90, y: 102, text: '金融商品取引法第二章' },
    { x: 60, y: 118, text: '次の行' },
  ];
  assert.deepEqual(
    toLines(words).map((line) => line.map((word) => word.text).join('')),
    ['問題20金融商品取引法第二章「開示」に関する', '次の行'],
  );
});

test('取り込み：問題文・肢・選択肢に分ける。表紙と白紙のページは飛ばす', () => {
  const questions = parseQuestions(booklet(), sitting);
  assert.equal(questions.length, 20);
  assert.deepEqual(questions[19], {
    no: 20,
    text: '次のうち，正しいものを選びなさい。（5点）',
    statements: ['一つ目。', '二つ目は長い。', '三つ目。', '四つ目'],
    choices: ['アイ', 'アウ', 'アエ', 'イウ', 'イエ', 'ウエ'],
  });
});

test('取り込み：18問の回・5点と6点・選択肢が5つの問題も読む', () => {
  const pages = booklet()
    .slice(0, 20)
    .map((lines, index) => {
      const point = index - 1 <= 10 ? '６' : '５'; // 6点が10問、5点が8問で100点
      return lines.map(([{ text }]) => [{ text: text.replace('５点', `${point}点`).replace('3．アエ 4．イウ 5．イエ 6．ウエ', '3．イウ 4．イエ 5．ウエ') }]);
    });
  const questions = parseQuestions(pages, sitting);
  assert.equal(questions.length, 18);
  assert.equal(questions[9].text, '次のうち，正しいものを選びなさい。（6点）');
  assert.equal(questions[10].text, '次のうち，正しいものを選びなさい。（5点）');
  assert.deepEqual(questions[17].choices, ['アイ', 'アウ', 'イウ', 'イエ', 'ウエ']);
});

test('取り込み：平成25年の冊子だけ、問題ごとの配点がなくてもよい', () => {
  const without = (from) => booklet().map((lines) => lines.map(([{ text }]) => [{ text: text.replace('（５点）', '').replace('令和 99 年第Ⅱ回', from) }]));
  assert.equal(parseQuestions(without('平成25年第Ⅰ回'), '平成25年第Ⅰ回')[0].text, '次のうち，正しいものを選びなさい。');
  assert.throws(() => parseQuestions(without('令和99年第Ⅱ回'), sitting), /配点の合計が 0点/);
});

test('取り込み：いつもの形でなければ止まる', () => {
  const parse = (change) => () => parseQuestions(booklet(change), sitting);
  assert.throws(parse({ 5: (lines) => lines.filter((line) => !line.startsWith('ウ．')) }), /問題5：いつもの形でない/);
  assert.throws(parse({ 6: (lines) => [...lines, '続きの文章'] }), /問題6：いつもの形でない/);
  assert.throws(parse({ 7: (lines) => lines.map((line) => line.replace('6．ウエ', '7．ウエ')) }), /問題7：いつもの形でない/);
  assert.throws(parse({ 8: (lines) => lines.map((line) => line.replace('5．イエ 6．ウエ', '')) }), /問題8：いつもの形でない/);
  assert.throws(parse({ 9: (lines) => lines.map((line) => line.replace('2．アウ 3．アエ', '2．アエ 3．アウ')) }), /問題9：いつもの形でない/);
  assert.throws(() => parseQuestions(booklet().slice(0, -1), sitting), /配点の合計が 95点/);
  assert.throws(() => parseQuestions(booklet().toSpliced(5, 1), sitting), /問題4：いつもの形でない/);
  assert.throws(() => parseQuestions(booklet(), '令和99年第Ⅰ回'), /問題のページがない/);
});

// 監査論はどれも 6、企業法は 1〜6 をくり返す表。law で企業法の1つを差し替える
function answerTable(law = {}) {
  const lines = [
    [{ x: 85, text: '令和９９年公認会計士試験第Ⅱ回短答式試験の正解、満点及び配点' }],
    [{ x: 378, text: '【監査論】' }, { x: 484, text: '【企業法】' }],
    [{ x: 367, text: '問題番号' }, { x: 473, text: '問題番号' }, { x: 525, text: '正解' }],
  ];
  for (let no = 1; no <= 20; no += 1) {
    const mark = no in law ? law[no] : String(((no - 1) % 6) + 1);
    const row = [{ x: 371, text: `問題${no}` }, { x: 428, text: '6' }];
    lines.push(mark === null ? row : [...row, { x: 477, text: `問題${no}` }, { x: 534, text: mark }]);
  }
  return lines;
}

test('取り込み：正解は【企業法】の列だけを読む。「-」は正解なし', () => {
  const answers = parseAnswers(answerTable({ 3: '-' }), sitting);
  assert.deepEqual(answers.slice(0, 7), [[1], [2], [], [4], [5], [6], [1]]);
  assert.equal(answers.length, 20);
});

test('取り込み：正解が読めないとき、別の回の表のときは止まる', () => {
  assert.throws(() => parseAnswers(answerTable({ 4: null }), sitting), /問題4：正解が読めない/);
  assert.throws(() => parseAnswers(answerTable({ 4: '7' }), sitting), /問題4：正解が読めない/);
  assert.throws(() => parseAnswers(answerTable(), '令和99年第Ⅰ回'), /別の回/);
});

test('取り込み：平成25年の正解は、ページの表から読む', () => {
  const table = (name, marks) =>
    `<table><caption>\n【${name}】 </caption><thead><tr><th>問題番号</th><th>正解</th></tr></thead><tbody>${marks
      .map((mark, index) => `<tr>\n<th>問題${index + 1}</th>\n <td>${mark}</td></tr>`)
      .join('')}<tr><th>&nbsp;</th><td>&nbsp;</td></tr></tbody></table>`;
  const html = `<h1>３．平成25年公認会計士試験第Ⅰ回短答式試験の正解、満点及び配点</h1>${table('監査論', [5, 5, 5])}${table('企業法', [1, 3, '-'])}`;
  assert.deepEqual(parseAnswerPage(html, '平成25年第Ⅰ回'), [[1], [3], []]);
  assert.throws(() => parseAnswerPage(html, '平成25年第Ⅱ回'), /別の回/);
  assert.deepEqual(parseAnswerPage(html.replace('企業法', '租税法'), '平成25年第Ⅰ回'), []); // 問題の数と合わないので、取り込みは止まる
});
