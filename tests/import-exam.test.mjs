import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clean, parseAnswers, parseQuestions, toLines } from '../scripts/import-exam.mjs';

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

test('取り込み：字の間の空白と見えない文字を取り、数字と句点をそろえる', () => {
  assert.equal(clean(' 10 分の\t１　以上\u0007｡'), '10分の1以上。');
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

test('取り込み：いつもの形でなければ止まる', () => {
  const parse = (change) => () => parseQuestions(booklet(change), sitting);
  assert.throws(parse({ 5: (lines) => lines.filter((line) => !line.startsWith('ウ．')) }), /問題5：いつもの形でない/);
  assert.throws(parse({ 6: (lines) => [...lines, '続きの文章'] }), /問題6：いつもの形でない/);
  assert.throws(parse({ 7: (lines) => lines.map((line) => line.replace('6．ウエ', '')) }), /問題7：いつもの形でない/);
  assert.throws(() => parseQuestions(booklet().slice(0, -1), sitting), /問題のページが 19/);
  assert.throws(() => parseQuestions(booklet(), '令和99年第Ⅰ回'), /問題のページが 0/);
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
