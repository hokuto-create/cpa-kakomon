import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canReadExplanation, canSeeAnalysis, canUseField } from '../src/core/access.js';
import { fullCitation, shortCitation } from '../src/core/cite.js';
import { fieldsOf, hasTags, joinData, yearsOf } from '../src/core/data.js';
import { answerText, isCorrect, statementMarks } from '../src/core/grade.js';
import { createRecordStore } from '../src/core/records.js';
import { analyze, latestOf, statusOf, summarize, wrongQuestions } from '../src/core/stats.js';
import { findSubject } from '../src/core/subjects.js';

const law = findSubject('law');
const PAIRS = ['アイ', 'アウ', 'アエ', 'イウ', 'イエ', 'ウエ'];
const question = (id, year, session, no, answer) => ({ id, year, session, subject: 'law', no, text: '問', choices: PAIRS, answer });

// テスト用の作りもの（本物の問題・出典ではない）
const data = joinData({
  exams: [
    {
      year: '令和99年',
      session: 2,
      accessed: '2099-01-05',
      sources: [{ title: '試験問題について', url: 'https://example.com/mondai' }],
    },
    { year: '令和99年', session: 1 },
  ],
  questions: [
    question('c', '令和99年', 1, 1, [1]),
    question('b', '令和99年', 2, 2, [2, 5]),
    question('a', '令和99年', 2, 1, [2]),
    question('d', '令和99年', 1, 2, []),
    question('e', '令和99年', 1, 3, [3]),
  ],
  tags: [
    { id: 'a', field: '機関', topics: ['株主総会', '取締役会'] },
    { id: 'b', field: '設立', topics: ['定款'] },
    { id: 'c', field: '機関', topics: ['取締役会'] },
    { id: 'd', field: '機関', topics: ['監査役'] },
  ],
  explanations: [{ id: 'a', text: '説明' }],
});
const ids = (questions) => questions.map((q) => q.id);

test('正誤：ふつう・複数正解・正解なし', () => {
  assert.equal(isCorrect({ answer: [2] }, 2), true);
  assert.equal(isCorrect({ answer: [2] }, 3), false);
  assert.equal(isCorrect({ answer: [2, 5] }, 5), true);
  assert.equal(isCorrect({ answer: [2, 5] }, 1), false);
  for (let choice = 1; choice <= 6; choice += 1) assert.equal(isCorrect({ answer: [] }, choice), true);
});

test('正解の見せ方：短い選択肢は中身も添える', () => {
  assert.equal(answerText({ answer: [2], choices: PAIRS }), '2（アウ）');
  assert.equal(answerText({ answer: [2, 5], choices: PAIRS }), '2（アウ）または 5（イエ）');
  assert.equal(answerText({ answer: [1], choices: ['とても長い選択肢の文章', '別の文章'] }), '1');
});

test('肢ごとの○×：正解の組合せに入っている肢が○。1つに決まらなければ出さない', () => {
  const statements = ['い', 'ろ', 'は', 'に'];
  assert.deepEqual(statementMarks({ statements, choices: PAIRS, answer: [2] }), [true, false, true, false]);
  assert.equal(statementMarks({ statements, choices: PAIRS, answer: [2, 5] }), null);
  assert.equal(statementMarks({ statements, choices: PAIRS, answer: [] }), null);
  assert.equal(statementMarks({ statements, choices: ['1つ', '2つ'], answer: [1] }), null);
});

test('結合：exams.json の順・問題番号の順に並び、タグと解説は id でつながる', () => {
  assert.deepEqual(ids(data.questions), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(data.byId.get('a').exam.fullName, '令和99年 第Ⅱ回');
  assert.equal(data.byId.get('a').explanation.text, '説明');
  assert.equal(data.byId.get('b').explanation, null);
  assert.equal(data.byId.get('e').tag, null);
});

test('年度別：年度ごとに回がまとまる', () => {
  const years = yearsOf(data, 'law');
  assert.equal(years.length, 1);
  assert.deepEqual(years[0].exams.map(({ exam, questions }) => [exam.sessionName, ids(questions)]), [
    ['第Ⅱ回', ['a', 'b']],
    ['第Ⅰ回', ['c', 'd', 'e']],
  ]);
});

test('分野別：subjects.js の順に並び、論点が2つの問題は両方に出る', () => {
  const fields = fieldsOf(data, law);
  assert.deepEqual(fields.map((f) => [f.field, ids(f.questions)]), [
    ['設立', ['b']],
    ['機関', ['a', 'c', 'd']],
  ]);
  assert.deepEqual(fields[1].topics.map((t) => [t.topic, ids(t.questions)]), [
    ['株主総会', ['a']],
    ['取締役会', ['a', 'c']],
    ['監査役', ['d']],
  ]);
});

test('分野別：論点は一覧の順に並び、一覧にない論点は後ろに出る', () => {
  const topicLists = [
    { subject: 'audit', field: '機関', topics: ['株主総会'] },
    { subject: 'law', field: '機関', topics: ['監査役', 'まだ問題のない論点', '取締役会'] },
  ];
  const fields = fieldsOf({ ...data, topicLists }, law);
  assert.deepEqual(fields[0].topics.map((t) => t.topic), ['定款']);
  assert.deepEqual(fields[1].topics.map((t) => [t.topic, ids(t.questions)]), [
    ['監査役', ['d']],
    ['取締役会', ['a', 'c']],
    ['株主総会', ['a']],
  ]);
});

test('分野の付いた問題があるかを見分ける', () => {
  assert.equal(hasTags(data), true);
  assert.equal(hasTags(joinData({ exams: data.exams, questions: data.questions, tags: [], explanations: [] })), false);
});

test('集計：同じ問題は最後の解答で数える', () => {
  const latest = latestOf([
    { id: 'a', choice: 2, at: 1 },
    { id: 'b', choice: 1, at: 2 },
    { id: 'a', choice: 3, at: 3 },
    { id: 'd', choice: 6, at: 4 },
    { id: 'なくなった問題', choice: 1, at: 5 },
  ]);
  assert.equal(statusOf(data.byId.get('a'), latest), 'wrong');
  assert.equal(statusOf(data.byId.get('d'), latest), 'correct');
  assert.equal(statusOf(data.byId.get('e'), latest), 'new');
  assert.deepEqual(summarize(data.questions, latest), { total: 5, solved: 3, correct: 1, wrong: 2, rate: 33 });
  assert.deepEqual(ids(wrongQuestions(data.questions, latest)), ['a', 'b']);
  assert.equal(summarize(data.questions, latestOf([])).rate, null);
});

test('集計：正解の入力を直すと、過去の記録の正誤も変わる', () => {
  const latest = latestOf([{ id: 'x', choice: 4, at: 1 }]);
  assert.equal(statusOf({ id: 'x', answer: [2] }, latest), 'wrong');
  assert.equal(statusOf({ id: 'x', answer: [4] }, latest), 'correct');
});

test('苦手分析：正答率の低い順、正解なしは数えない、まだの分野は後ろ', () => {
  const latest = latestOf([
    { id: 'a', choice: 1, at: 1 },
    { id: 'c', choice: 1, at: 2 },
    { id: 'd', choice: 1, at: 3 },
  ]);
  const { fields, weakTopics } = analyze(data, law, latest);
  assert.deepEqual(fields.map((f) => [f.field, f.correct, f.solved, f.total, f.rate]), [
    ['機関', 1, 2, 2, 50],
    ['設立', 0, 0, 1, null],
  ]);
  assert.deepEqual(weakTopics.map((t) => [t.topic, t.rate]), [
    ['株主総会', 0],
    ['取締役会', 50],
  ]);
});

test('無料と有料：無料は設立だけ、有料は全部', () => {
  assert.deepEqual(law.fields.filter((field) => canUseField(law, field, false)), ['設立']);
  assert.deepEqual(law.fields.filter((field) => canUseField(law, field, true)), law.fields);
  assert.deepEqual([canReadExplanation(false), canReadExplanation(true)], [false, true]);
  assert.deepEqual([canSeeAnalysis(false), canSeeAnalysis(true)], [false, true]);
});

test('出典：加工した旨と利用日を出す', () => {
  const [official] = data.exams;
  assert.equal(shortCitation(official), '出典：令和99年 第Ⅱ回短答式試験（公認会計士・監査審査会）を加工して作成');
  assert.deepEqual(fullCitation(official), {
    sources: [{ label: '「試験問題について」（公認会計士・監査審査会）', url: 'https://example.com/mondai' }],
    suffix: 'を加工して作成（2099年1月5日に利用）',
  });
});

test('1年に1回だけの年：回の番号の代わりに name を出し、出典には付けない', () => {
  const { exams } = joinData({ exams: [{ year: '令和3年', session: 1, name: '短答式' }], questions: [], tags: [], explanations: [] });
  assert.equal(exams[0].fullName, '令和3年 短答式');
  assert.equal(shortCitation(exams[0]), '出典：令和3年短答式試験（公認会計士・監査審査会）を加工して作成');
});

// ---- 記録の保存 ----

function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    readText: async (key) => map.get(key) ?? null,
    writeText: async (key, text) => void map.set(key, text),
  };
}
const attempt = (id, at) => ({ id, choice: 1, at });

test('記録：続けて保存しても、別のタブの分があっても消えない', async () => {
  const storage = memoryStorage();
  const tab1 = createRecordStore(storage);
  const tab2 = createRecordStore(storage);
  await Promise.all([tab1.append(attempt('a', 1)), tab1.append(attempt('b', 2)), tab1.append(attempt('c', 3))]);
  await tab2.append(attempt('d', 4));
  await tab1.append(attempt('e', 5));
  assert.deepEqual((await tab2.load()).map((a) => a.id), ['a', 'b', 'c', 'd', 'e']);
});

test('記録：1回保存に失敗しても、次からは保存できる', async () => {
  const storage = memoryStorage();
  let full = true;
  const store = createRecordStore({
    readText: storage.readText,
    writeText: async (key, text) => {
      if (full) throw new Error('いっぱい');
      await storage.writeText(key, text);
    },
  });
  await assert.rejects(store.append(attempt('a', 1)));
  full = false;
  await store.append(attempt('b', 2));
  assert.deepEqual((await store.load()).map((a) => a.id), ['b']);
});

test('記録：読めない記録は、消さずに別の名前で残す', async () => {
  const storage = memoryStorage({ records: 'こわれた記録' });
  const store = createRecordStore(storage);
  assert.deepEqual(await store.load(), []);
  await store.append(attempt('a', 1));
  assert.deepEqual((await store.load()).map((a) => a.id), ['a']);
  assert.equal(storage.map.get('records-unreadable'), 'こわれた記録');
});
