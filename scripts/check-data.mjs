// 問題データの点検。まちがいがあれば止める（npm run check・npm run build・公開のときに動く）。
//   node scripts/check-data.mjs
// 画面に出すデータ（本試験の問題に、data/extra（空）か環境変数 KAKOMON_DATA の場所のデータを足したもの）を点検する。
// あわせて、公開リポジトリに本物の分野タグ・解説が混ざっていないかも調べる。

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDITOR_NAME } from '../src/config.js';
import { examKey } from '../src/core/data.js';
import { REVISED_BY, REVISED_KINDS } from '../src/core/grade.js';
import { findSubject, subjectOf, SUBJECTS } from '../src/core/subjects.js';
import { blockErrors, choiceErrors, isText, isTextList, statementErrors } from './check-material.mjs';

const ROOT = resolve(import.meta.dirname, '..');
// data/ に置けるファイル。本試験の問題は科目ごと（law.json など）、足すデータは残りの5つ
const FILES = [
  ...SUBJECTS.map(({ id }) => `${id}.json`),
  'exams.json',
  'questions.json',
  'tags.json',
  'topics.json',
  'explanations.json',
];

// 公開リポジトリでは空にしておくファイル
const PRIVATE = { 'tags.json': '分野タグ', 'topics.json': '論点の一覧', 'explanations.json': '解説' };
// 上の3つを暗号にしたもの（scripts/lock.mjs が作る）。これは公開してよい
const LOCKED = 'data/locked.json';

const BLOCKS = ['material', 'tail', 'after']; // 問題の中の資料：問題文のあと・肢のあと・選択肢のあと
const KEYS = {
  question: ['id', 'year', 'session', 'subject', 'no', 'text', 'statements', 'choices', 'head', ...BLOCKS, 'answer', 'revised', 'note', 'case'],
  case: ['id', 'year', 'session', 'subject', 'from', 'to', 'text', 'material', 'case'],
  tag: ['id', 'field', 'topics'],
  topicList: ['subject', 'field', 'topics'],
  explanation: ['id', 'text', 'statements'],
  exam: ['year', 'session', 'name', 'sources', 'accessed'],
};

// データの中身を点検して、見つけたまちがいの一覧を返す
export function checkData({ questions, cases = [], tags, topicLists, explanations, exams }, editorName = EDITOR_NAME) {
  const errors = [];
  const lists = {
    '問題（questions）': questions,
    '共通の資料（cases）': cases,
    'tags.json': tags,
    'topics.json': topicLists,
    'explanations.json': explanations,
    'exams.json': exams,
  };
  for (const [name, list] of Object.entries(lists)) {
    if (!Array.isArray(list)) errors.push(`${name}：[ ] で囲んだ一覧にする`);
  }
  if (errors.length > 0) return errors;

  const checkKeys = (kind, where, item) => {
    const unknown = Object.keys(item).filter((key) => !KEYS[kind].includes(key));
    if (unknown.length > 0) errors.push(`${where}：知らない項目 ${unknown.join('、')}`);
  };
  const checkUnique = (where, key, seen) => {
    if (seen.has(key)) errors.push(`${where}：同じものが2つある`);
  };

  // 回（出典）
  const examByKey = new Map();
  for (const exam of exams) {
    const where = `exams.json ${exam.year} 第${exam.session}回`;
    checkKeys('exam', where, exam);
    checkUnique(where, examKey(exam), examByKey);
    examByKey.set(examKey(exam), exam);
    if (!isText(exam.year)) errors.push(`${where}：year（年度）がない`);
    if (![1, 2].includes(exam.session) && !isText(exam.name)) errors.push(`${where}：session は 1 か 2。ほかの回は name（回の名前）も書く`);
    const hasSources =
      Array.isArray(exam.sources) &&
      exam.sources.length > 0 &&
      exam.sources.every((source) => isText(source?.title) && /^https:\/\//.test(source?.url ?? ''));
    if (!hasSources) errors.push(`${where}：出典（sources の title と url）がない`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(exam.accessed ?? '')) errors.push(`${where}：accessed（利用した日。2026-12-25 の形）がない`);
    if (!isText(editorName)) errors.push(`${where}：src/config.js の EDITOR_NAME（加工した人の名前）が空のまま`);
  }

  // 問題と共通の資料の、同じところ
  const checkItem = (kind, where, item, seen) => {
    checkKeys(kind, where, item);
    if (!isText(item.id)) errors.push(`${where}：id がない`);
    checkUnique(where, item.id, seen);
    seen.set(item.id, item);
    if (!examByKey.has(examKey(item))) errors.push(`${where}：exams.json に「${item.year} ${item.session}」の回がない`);
    if (!findSubject(item.subject)) errors.push(`${where}：知らない科目 ${item.subject}`);
    else if (subjectOf(`${item.id}`)?.id !== item.subject) errors.push(`${where}：id の頭が、科目（${item.subject}）と違う`);
    if (!isText(item.text)) errors.push(`${where}：text（問題文）がない`);
    for (const name of BLOCKS) {
      if (item[name] === undefined) continue;
      for (const error of blockErrors(item[name])) errors.push(`${where} ${name}（資料）：${error}`);
    }
  };

  // 問題 from〜to に共通の資料があれば、その id（いくつもあれば、いちばん範囲の狭いもの）を case に書く
  const checkCase = (where, item, from, to) => {
    const [nearest] = cases
      .filter((other) => other !== item && other.subject === item.subject && examKey(other) === examKey(item))
      .filter((other) => other.from <= from && to <= other.to)
      .sort((x, y) => x.to - x.from - (y.to - y.from));
    if (item.case === nearest?.id) return;
    errors.push(`${where}：case（共通の資料の id）は、${nearest ? `${nearest.id} と書く` : '書かない（共通の資料がない）'}`);
  };

  // 共通の資料（総合問題）。from〜to は、その資料を使う問題番号
  const caseById = new Map();
  for (const item of cases) {
    const where = `共通の資料 ${item.id}`;
    checkItem('case', where, item, caseById);
    const isRange = Number.isInteger(item.from) && Number.isInteger(item.to) && item.from < item.to;
    if (!isRange) errors.push(`${where}：from と to（問題番号）がない`);
    checkCase(where, item, item.from, item.to);
  }

  // 問題
  const questionById = new Map();
  const numbers = new Set();
  for (const question of questions) {
    const where = `問題 ${question.id}`;
    checkItem('question', where, question, questionById);
    if (!Number.isInteger(question.no) || question.no < 1) errors.push(`${where}：no（問題番号）がない`);
    const number = `${examKey(question)}/${question.subject}/${question.no}`;
    checkUnique(`${where} 問題${question.no}`, number, numbers);
    numbers.add(number);
    checkCase(where, question, question.no, question.no);

    if (question.statements !== undefined) {
      for (const error of statementErrors(question.statements)) errors.push(`${where} statements（肢）：${error}`);
    }
    for (const error of choiceErrors(question)) errors.push(`${where}：${error}`);
    // 改正で正解が成り立たなくなった問題（問題の画面の上に帯を出す）
    if (question.revised !== undefined) {
      const { by, now, ...rest } = question.revised ?? {};
      const kinds = `by は ${Object.keys(REVISED_BY).join('・')}、now は ${REVISED_KINDS.join('・')} のどれか`;
      if (!(by in REVISED_BY) || !REVISED_KINDS.includes(now) || Object.keys(rest).length > 0) errors.push(`${where}：revised（改正）の ${kinds}`);
      if (Array.isArray(question.answer) && question.answer.length === 0) errors.push(`${where}：正解なしの問題に revised（改正）は付けない`);
    }
    if (!Array.isArray(question.choices)) continue;

    const { answer } = question;
    if (!Array.isArray(answer)) {
      errors.push(`${where}：answer は [2] のような一覧にする`);
    } else if (answer.length === 0) {
      // 入力漏れと区別するため、正解なしには理由を必ず書く
      if (!isText(question.note)) errors.push(`${where}：正解なし（answer が []）なら、note に理由を書く`);
    } else {
      const inRange = answer.every((n) => Number.isInteger(n) && n >= 1 && n <= question.choices.length);
      if (!inRange || new Set(answer).size !== answer.length) {
        errors.push(`${where}：answer は 1〜${question.choices.length} の番号を1つずつ書く`);
      }
    }
  }

  // 回ごとに、問題1から番号が続いているか（入れ忘れを見つける）
  for (const [key, list] of Map.groupBy(questions, (q) => `${examKey(q)}/${q.subject}`)) {
    const last = Math.max(...list.map((q) => q.no));
    if (last > list.length) errors.push(`問題 ${key}：番号が抜けている（問題${last}まであるのに ${list.length}問）`);
  }

  // 論点の一覧（分野ごと。書いた順に画面に出る）
  const listed = new Map();
  for (const list of topicLists) {
    const where = `topics.json ${list.field}`;
    const key = `${list.subject}/${list.field}`;
    checkKeys('topicList', where, list);
    checkUnique(where, key, listed);
    listed.set(key, list.topics);
    const subject = findSubject(list.subject);
    if (!subject) errors.push(`${where}：知らない科目 ${list.subject}`);
    else if (!subject.fields.includes(list.field)) errors.push(`${where}：subjects.js にない分野 ${list.field}`);
    if (!isTextList(list.topics)) errors.push(`${where}：topics（論点）がない`);
    else if (new Set(list.topics).size !== list.topics.length) errors.push(`${where}：同じ論点が2つある`);
  }

  // 分野・論点
  const tagged = new Set();
  for (const tag of tags) {
    const where = `tags.json ${tag.id}`;
    checkKeys('tag', where, tag);
    checkUnique(where, tag.id, tagged);
    tagged.add(tag.id);
    const question = questionById.get(tag.id);
    if (!question) errors.push(`${where}：この id の問題がない`);
    const subject = question && findSubject(question.subject);
    if (subject && !subject.fields.includes(tag.field)) errors.push(`${where}：subjects.js にない分野 ${tag.field}`);
    if (!isTextList(tag.topics)) {
      errors.push(`${where}：topics（論点）がない`);
    } else if (subject && topicLists.length > 0) {
      // 書きまちがいで論点が分かれないように、一覧にある名前だけを使う
      const names = listed.get(`${question.subject}/${tag.field}`) ?? [];
      const unknown = tag.topics.filter((topic) => !names.includes(topic));
      if (unknown.length > 0) errors.push(`${where}：topics.json の「${tag.field}」にない論点 ${unknown.join('、')}`);
    }
  }

  // 解説
  const explained = new Set();
  for (const explanation of explanations) {
    const where = `explanations.json ${explanation.id}`;
    checkKeys('explanation', where, explanation);
    checkUnique(where, explanation.id, explained);
    explained.add(explanation.id);
    const question = questionById.get(explanation.id);
    if (!question) errors.push(`${where}：この id の問題がない`);
    const { text, statements } = explanation;
    if (text === undefined && statements === undefined) errors.push(`${where}：statements（肢ごとの解説）か text（全体の解説）を書く`);
    if (text !== undefined && !isText(text)) errors.push(`${where}：text（全体の解説）が空`);
    if (statements !== undefined && (!isTextList(statements) || statements.length !== question?.statements?.length)) {
      errors.push(`${where}：statements（肢ごとの解説）は、問題の肢と同じ数にする`);
    }
  }

  return errors;
}

const isBase64 = (value) => typeof value === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(value);

// 公開リポジトリには、分野タグ・論点の一覧・解説を1件も入れない（暗号にしたものだけ）。root の中をすべて調べる
export function checkPublic(root) {
  const errors = [];
  const skip = new Set(['node_modules', 'dist', '.git']);

  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const path = join(dir, entry.name);
      const where = relative(root, path);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (entry.name === 'site_key.txt') errors.push(`${where}：合言葉のファイル。公開リポジトリには入れない`);
      if (where === LOCKED) {
        const { iv, data, ...others } = JSON.parse(readFileSync(path, 'utf8'));
        if (!isBase64(iv) || !isBase64(data) || Object.keys(others).length > 0) {
          errors.push(`${where}：暗号でないものが入っている。npm run lock で作り直す`);
        }
        continue;
      }
      const inData = where.startsWith('data/');
      if (inData && !FILES.includes(entry.name) && entry.name !== 'README.md') {
        errors.push(`${where}：data/ に置けるのは ${FILES.join('・')} と README.md だけ`);
      }
      if (!Object.hasOwn(PRIVATE, entry.name)) continue;
      const items = JSON.parse(readFileSync(path, 'utf8'));
      const count = Array.isArray(items) ? items.length : 1;
      if (count > 0) {
        errors.push(`${where}：${PRIVATE[entry.name]}が ${count}件ある。公開リポジトリには入れない`);
      }
    }
  };

  walk(root);
  return errors;
}

// 画面に出すデータ：本試験の問題と出典に、dir の5つのファイルを足す（src/dataset.js と同じ）
export function readData(dir) {
  const read = (folder, name) => JSON.parse(readFileSync(join(folder, name), 'utf8'));
  const exam = join(ROOT, 'data/exam');
  const subjects = SUBJECTS.map(({ id }) => {
    const { questions, cases = [] } = read(exam, `${id}.json`);
    const stray = [...questions, ...cases].find((item) => item.subject !== id);
    if (stray) throw new Error(`data/exam/${id}.json に、ほかの科目のものがある（${stray.id}）`);
    return { questions, cases };
  });
  return {
    exams: [...read(exam, 'exams.json'), ...read(dir, 'exams.json')],
    questions: [...subjects.flatMap(({ questions }) => questions), ...read(dir, 'questions.json')],
    cases: subjects.flatMap(({ cases }) => cases),
    tags: read(dir, 'tags.json'),
    topicLists: read(dir, 'topics.json'),
    explanations: read(dir, 'explanations.json'),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = readData(resolve(ROOT, process.env.KAKOMON_DATA ?? 'data/extra'));
  const errors = [...checkPublic(ROOT), ...checkData(data)];
  if (errors.length > 0) {
    console.error(`データの点検：${errors.length}件のまちがい`);
    for (const error of errors) console.error(`・${error}`);
    process.exit(1);
  }
  console.log(`データの点検：問題なし（問題 ${data.questions.length}・分野タグ ${data.tags.length}・解説 ${data.explanations.length}）`);
  // 分野を決めた科目（subjects.js の fields がある科目）で、分野を付けていない問題
  const tagged = new Set(data.tags.map((tag) => tag.id));
  for (const { id, name, fields } of SUBJECTS) {
    const untagged = data.questions.filter((question) => question.subject === id && !tagged.has(question.id));
    if (fields.length > 0 && untagged.length > 0) console.log(`注意：${name}に、分野タグのない問題が ${untagged.length}問。分野別には出ない`);
  }
}
