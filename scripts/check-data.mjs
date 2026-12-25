// 問題データの点検。まちがいがあれば止める（npm run check・npm run build・公開のときに動く）。
//   node scripts/check-data.mjs
// 画面に出すデータ（本試験の問題に、data/extra（空）か環境変数 KAKOMON_DATA の場所のデータを足したもの）を点検する。
// あわせて、公開リポジトリに本物の分野タグ・解説が混ざっていないかも調べる。

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDITOR_NAME } from '../src/config.js';
import { examKey } from '../src/core/data.js';
import { findSubject } from '../src/core/subjects.js';

const ROOT = resolve(import.meta.dirname, '..');
const FILES = ['questions.json', 'tags.json', 'topics.json', 'explanations.json', 'exams.json'];

// 公開リポジトリでは空にしておくファイル
const PRIVATE = { 'tags.json': '分野タグ', 'topics.json': '論点の一覧', 'explanations.json': '解説' };
// 上の3つを暗号にしたもの（scripts/lock.mjs が作る）。これは公開してよい
const LOCKED = 'data/locked.json';

const KEYS = {
  question: ['id', 'year', 'session', 'subject', 'no', 'text', 'statements', 'choices', 'answer', 'note'],
  tag: ['id', 'field', 'topics'],
  topicList: ['subject', 'field', 'topics'],
  explanation: ['id', 'text', 'statements'],
  exam: ['year', 'session', 'name', 'sources', 'accessed'],
};

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isTextList = (value) => Array.isArray(value) && value.length > 0 && value.every(isText);

// 5つのデータの中身を点検して、見つけたまちがいの一覧を返す
export function checkData({ questions, tags, topicLists, explanations, exams }, editorName = EDITOR_NAME) {
  const errors = [];
  const lists = {
    'questions.json': questions,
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

  // 問題
  const questionById = new Map();
  const numbers = new Set();
  for (const question of questions) {
    const where = `questions.json ${question.id}`;
    checkKeys('question', where, question);
    if (!isText(question.id)) errors.push(`${where}：id がない`);
    checkUnique(where, question.id, questionById);
    questionById.set(question.id, question);

    const exam = examByKey.get(examKey(question));
    if (!exam) errors.push(`${where}：exams.json に「${question.year} ${question.session}」の回がない`);
    if (!findSubject(question.subject)) errors.push(`${where}：知らない科目 ${question.subject}`);
    if (!Number.isInteger(question.no) || question.no < 1) errors.push(`${where}：no（問題番号）がない`);
    const number = `${examKey(question)}/${question.subject}/${question.no}`;
    checkUnique(`${where} 問題${question.no}`, number, numbers);
    numbers.add(number);

    if (!isText(question.text)) errors.push(`${where}：text（問題文）がない`);
    if (question.statements !== undefined && !isTextList(question.statements)) errors.push(`${where}：statements（肢）に空のものがある`);
    if (!isTextList(question.choices) || question.choices.length < 2) {
      errors.push(`${where}：choices（選択肢）が足りない`);
      continue;
    }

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
    if (last > list.length) errors.push(`questions.json ${key}：番号が抜けている（問題${last}まであるのに ${list.length}問）`);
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
  return {
    exams: [...read(exam, 'exams.json'), ...read(dir, 'exams.json')],
    questions: [...read(exam, 'questions.json'), ...read(dir, 'questions.json')],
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
  const untagged = data.questions.length - data.tags.length;
  console.log(`データの点検：問題なし（問題 ${data.questions.length}・分野タグ ${data.tags.length}・解説 ${data.explanations.length}）`);
  if (untagged > 0) console.log(`注意：分野タグのない問題が ${untagged}問。分野別には出ない`);
}
