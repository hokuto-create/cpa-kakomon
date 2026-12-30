import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canReadExplanation, canSeeAnalysis, canUseField } from '../src/core/access.js';
import { EXPLANATION_NOTES, fullCitation, shortCitation } from '../src/core/cite.js';
import { fieldsOf, hasTags, joinData, partialNote, yearsOf } from '../src/core/data.js';
import { answerText, choiceLayout, isCorrect, revisedWords, statementMarks } from '../src/core/grade.js';
import { parseMarkup, placeCells, plainText, widthOf } from '../src/core/markup.js';
import { createRecordStore } from '../src/core/records.js';
import { analyze, latestOf, statusOf, summarize, wrongQuestions } from '../src/core/stats.js';
import { SUBJECTS, findSubject, subjectOf } from '../src/core/subjects.js';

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

test('改正の帯：何が改正されたかと、いまの正解がどうなるかで、見出しと文が決まる', () => {
  assert.deepEqual(revisedWords({ by: '法改正', now: 'なし' }), {
    title: '法改正で、正解がなくなりました',
    text: 'いまの法令では、当てはまる選択肢がありません。',
  });
  assert.deepEqual(revisedWords({ by: '法改正', now: '1つでない' }), {
    title: '法改正で、正解がなくなりました',
    text: 'いまの法令では、正解が1つに決まりません。',
  });
  assert.deepEqual(revisedWords({ by: '基準の改正', now: '変わる' }), {
    title: '基準の改正で、正解が変わりました',
    text: 'いまの基準では、正解が別の番号になります。',
  });
});

test('正解の見せ方：短い選択肢は中身も添える', () => {
  assert.equal(answerText({ answer: [2], choices: PAIRS }), '2（アウ）');
  assert.equal(answerText({ answer: [2, 5], choices: PAIRS }), '2（アウ）または 5（イエ）');
  assert.equal(answerText({ answer: [1], choices: ['1,756,339千円', '20千円'] }), '1（1,756,339千円）');
  assert.equal(answerText({ answer: [1], choices: ['とても長い選択肢の文章', '別の文章'] }), '1');
  assert.equal(answerText({ answer: [1], choices: [['正', '誤'], ['誤', '正']], head: [['ア', 'イ']] }), '1');
});

test('選択肢の並べ方：長さと、欄に分かれているかで決める', () => {
  assert.equal(choiceLayout({ choices: PAIRS }), 'short');
  assert.equal(choiceLayout({ choices: ['5個', '1,234,567千円'] }), 'middle');
  assert.equal(choiceLayout({ choices: ['アイ', 'とても長い選択肢の文章'] }), 'long');
  assert.equal(choiceLayout({ choices: [['正', '誤'], ['誤', '正']], head: [['ア', 'イ']] }), 'columns');
  assert.equal(choiceLayout({ choices: [['ア　120円', 'イ　80円'], ['ア　100円', 'イ　60円']] }), 'items');
});

test('肢ごとの○×：正解の組合せに入っている肢が○。1つに決まらなければ出さない', () => {
  const text = '正しいものの組合せとして最も適切な番号を一つ選びなさい。';
  const statements = ['い', 'ろ', 'は', 'に'];
  assert.deepEqual(statementMarks({ text, statements, choices: PAIRS, answer: [2] }), [true, false, true, false]);
  assert.equal(statementMarks({ text, statements, choices: PAIRS, answer: [2, 5] }), null);
  assert.equal(statementMarks({ text, statements, choices: PAIRS, answer: [] }), null);
  assert.equal(statementMarks({ text, statements, choices: ['1つ', '2つ'], answer: [1] }), null);
  assert.equal(statementMarks({ text, statements, choices: [['ア', 'イ'], ['イ', 'ウ']], answer: [1] }), null);
});

test('肢ごとの○×：誤っているものを選ぶ問題では、正解の組合せに入っている肢が×', () => {
  const statements = ['い', 'ろ', 'は', 'に'];
  const marks = (text) => statementMarks({ text, statements, choices: PAIRS, answer: [2] });
  const wrong = [false, true, false, true];
  assert.deepEqual(marks('次の記述のうち，誤っているものが二つある。その記号の組合せを選びなさい。'), wrong);
  assert.deepEqual(marks('次の記述のうち，正しくないものが二つある。'), wrong);
  assert.deepEqual(marks('次の記述のうち，誤っていると考えられるものが二つある。'), wrong);
  assert.deepEqual(marks('次の記述のうち，正しいものが二つある。'), [true, false, true, false]);
});

test('肢ごとの○×：正しいか誤りかを聞いていない問題では出さない', () => {
  const statements = ['い', 'ろ', 'は', 'に'];
  const text = '次の記述を発生した順に並べ替えたとき，2番目と3番目の記述の組合せとして最も適切な番号を一つ選びなさい。';
  assert.equal(statementMarks({ text, statements, choices: PAIRS, answer: [1] }), null);
});

test('問題の id から科目を求める', () => {
  assert.equal(subjectOf('fin-2026-2-01').name, '財務会計論');
  assert.equal(subjectOf('math-2026-2-01'), undefined);
});

// ---- 文の中の印と、表 ----

test('文の中の印：下線・上付き・空欄・分数を分ける', () => {
  assert.deepEqual(parseMarkup('ア<u>イ</u>ウ<frac>1|2</frac>'), [
    { text: 'ア' },
    { tag: 'u', text: 'イ' },
    { text: 'ウ' },
    { tag: 'frac', text: '1|2' },
  ]);
  assert.deepEqual(parseMarkup('印なし'), [{ text: '印なし' }]);
  assert.deepEqual(parseMarkup('<box></box>'), [{ tag: 'box', text: '' }]);
  assert.equal(plainText('10<sup>3</sup>㎡の<u>土地</u>'), '103㎡の土地');
});

test('文の幅：半角は0.6、改行があれば長い行', () => {
  assert.equal(widthOf('アイウ'), 3);
  assert.equal(widthOf('1,000円'), 4);
  assert.equal(widthOf('ア\nアイ'), 2);
});

test('表：またがるますを飛ばして置き、数が合わなければ null', () => {
  const rows = [
    [{ t: '項目', rs: 2 }, { t: '金額', cs: 2, a: 'c' }],
    ['当期', '前期'],
    ['売上', '10', '20'],
  ];
  const placed = placeCells(rows, 3);
  assert.deepEqual(placed.map((line) => line.map(({ text, column }) => [text, column])), [
    [['項目', 0], ['金額', 1]],
    [['当期', 1], ['前期', 2]],
    [['売上', 0], ['10', 1], ['20', 2]],
  ]);
  assert.deepEqual(placed[0][1], { text: '金額', row: 0, column: 1, cs: 2, rs: 1, align: 'c' });
  assert.equal(placeCells(rows, 4), null);
  assert.equal(placeCells([['1', '2'], ['3']], 2), null);
  assert.equal(placeCells([['1', { t: '2', rs: 2 }]], 2), null);
});

test('結合：exams.json の順・問題番号の順に並び、タグと解説は id でつながる', () => {
  assert.deepEqual(ids(data.questions), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(data.byId.get('a').exam.fullName, '令和99年 第Ⅱ回');
  assert.equal(data.byId.get('a').explanation.text, '説明');
  assert.equal(data.byId.get('b').explanation, null);
  assert.equal(data.byId.get('e').tag, null);
});

test('結合：共通の資料は、外から内の順に問題に付く', () => {
  const exam = { year: '令和99年', session: 1 };
  const { byId } = joinData({
    exams: [exam],
    questions: [question('a', '令和99年', 1, 1, [1]), { ...question('b', '令和99年', 1, 2, [1]), case: 'c1' }, { ...question('c', '令和99年', 1, 3, [1]), case: 'c2' }],
    cases: [{ id: 'c1', ...exam, from: 2, to: 3 }, { id: 'c2', ...exam, from: 3, to: 3, case: 'c1' }],
    tags: [],
    explanations: [],
  });
  assert.deepEqual(['a', 'b', 'c'].map((id) => ids(byId.get(id).cases)), [[], ['c1'], ['c1', 'c2']]);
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
  assert.equal(hasTags(data, 'law'), true);
  assert.equal(hasTags(data, 'audit'), false); // 分野を付けていない科目
  assert.equal(hasTags(joinData({ exams: data.exams, questions: data.questions, tags: [], explanations: [] }), 'law'), false);
});

test('一部の問題にだけ分野を付けた科目では、その数を出す', () => {
  assert.match(partialNote(data, law), /5問のうち4問/);
  assert.equal(partialNote({ questions: data.questions.filter((q) => q.tag) }, law), null);
});

test('分野のある科目には、解説の下に出す注がある', () => {
  for (const { id, fields } of SUBJECTS) assert.equal(id in EXPLANATION_NOTES, fields.length > 0, id);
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

test('無料と有料：無料は企業法の設立・監査論の監査総論・財務会計論の財務会計の基礎概念だけ、有料は全部', () => {
  assert.deepEqual(law.fields.filter((field) => canUseField(law, field, false)), ['設立']);
  assert.deepEqual(law.fields.filter((field) => canUseField(law, field, true)), law.fields);
  const audit = findSubject('audit');
  assert.deepEqual(audit.fields.filter((field) => canUseField(audit, field, false)), ['監査総論']);
  assert.deepEqual(audit.fields.filter((field) => canUseField(audit, field, true)), audit.fields);
  const fin = findSubject('fin');
  assert.deepEqual(fin.fields.filter((field) => canUseField(fin, field, false)), ['財務会計の基礎概念']);
  assert.deepEqual(fin.fields.filter((field) => canUseField(fin, field, true)), fin.fields);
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
