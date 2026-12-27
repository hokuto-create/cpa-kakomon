// 問題の文・資料・選択肢の形の点検（check-data.mjs で使う）。見つけたまちがいの文を、1つずつ返す。

import { parseMarkup, placeCells } from '../src/core/markup.js';

export const isText = (value) => typeof value === 'string' && value.trim() !== '';
export const isTextList = (value) => Array.isArray(value) && value.length > 0 && value.every(isText);

// 資料の種類と、いっしょに書ける項目
const KEYS = {
  p: ['in', 'hang', 'end', 'right', 'mid'], // 段落
  box: ['in'], // 枠で囲んだもの
  row: ['in'], // 左右に並べたもの
  list: ['in'], // 語群
  rows: ['in', 'al', 'head', 'cap', 'line', 'h', 'v'], // 表
};
const CELL_KEYS = ['t', 'cs', 'rs', 'a'];

const unknownKeys = (item, known) => Object.keys(item).filter((key) => !known.includes(key));

// 文の中の印（下線・上付き・空欄・分数）の書きまちがい
function* markupErrors(text) {
  for (const { tag, text: inner } of parseMarkup(text)) {
    if (/[<>]/.test(inner)) yield `文の中の印（<u> など）のまちがい「${text}」`;
    if (tag === 'frac' && inner.split('|').length !== 2) yield `分数は <frac>分子|分母</frac> と書く「${text}」`;
  }
}

function* textErrors(text, name) {
  if (isText(text)) yield* markupErrors(text);
  else yield `${name}が空`;
}

// 表のます。欄に分かれた選択肢の見出しも同じ形
function* cellErrors(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0 || !rows.every(Array.isArray)) {
    yield '表の行がない';
    return;
  }
  for (const cell of rows.flat()) {
    const { t, cs = 1, rs = 1, a = 'l', ...others } = typeof cell === 'string' ? { t: cell } : (cell ?? {});
    const isSpan = (value) => Number.isInteger(value) && value >= 1;
    if (typeof t !== 'string' || !isSpan(cs) || !isSpan(rs) || !/^[lcr]$/.test(a) || Object.keys(others).length > 0) {
      yield `ますは文字列か { ${CELL_KEYS.join('・')} } で書く（${JSON.stringify(cell)}）`;
      return;
    }
    yield* markupErrors(t);
  }
  if (!placeCells(rows, columns)) yield `ますの数が、列の数（${columns}）と合わない（${JSON.stringify(rows[0])}…）`;
}

function* tableErrors({ rows, al, head = 0, cap, line, h, v }) {
  if (!/^[lcr]+$/.test(al ?? '')) {
    yield '表の al は、列ごとの揃えを l・c・r で書く';
    return;
  }
  const errors = [...cellErrors(rows, al.length)];
  yield* errors;
  if (errors.length > 0) return;

  const headRows = Number.isInteger(head) && head >= 0 && head < rows.length;
  if (!headRows) yield '表の head は、見出しの行の数にする';
  // 見出しと中身は別のまとまりになるので、またがるますがあると画面でずれる
  else if (placeCells(rows, al.length).some((cells, row) => row < head && cells.some(({ rs }) => row + rs > head))) {
    yield '見出しのますが、中身の行にまたがっている';
  }

  const isLines = (lines, count, length) =>
    lines.length === count && lines.every((marks) => marks.length === length && /^[01]+$/.test(marks));
  if (line !== undefined && (line !== 'all' || h || v)) yield "表の line は 'all' だけ。h・v といっしょには書かない";
  if (h && !isLines(h, rows.length + 1, al.length)) yield '表の h（横の罫線）は、（行の数＋1）本 × 列の数の 0・1 で書く';
  if (v && !isLines(v, rows.length, al.length + 1)) yield '表の v（縦の罫線）は、行ごとに（列の数＋1）個の 0・1 で書く';

  const isCaption = (parts) => Array.isArray(parts) && parts.length >= 1 && parts.length <= 3 && parts.every((part) => typeof part === 'string');
  if (cap !== undefined && !(Array.isArray(cap) && cap.length > 0 && cap.every(isCaption))) {
    yield '表の cap（題）は、1行を［題］［題，単位］［左，題，単位］のどれかで書く';
  }
}

// 資料（段落・枠・左右・語群・表の一覧）
export function* blockErrors(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    yield '中身がない';
    return;
  }
  for (const block of blocks) {
    const kinds = Object.keys(KEYS).filter((kind) => Object.hasOwn(block ?? {}, kind));
    if (kinds.length !== 1) {
      yield `${Object.keys(KEYS).join('・')} のどれか1つを書く（${JSON.stringify(block)}）`;
      continue;
    }
    const [kind] = kinds;
    const unknown = unknownKeys(block, [kind, ...KEYS[kind]]);
    if (unknown.length > 0) yield `知らない項目 ${unknown.join('、')}`;
    for (const key of ['in', 'hang']) {
      if (block[key] !== undefined && !(Number.isFinite(block[key]) && block[key] >= 0)) yield `${key}（字下げ）は 0 以上の数にする`;
    }
    if (kind === 'p') {
      yield* textErrors(block.p, '段落');
      if (block.end !== undefined) yield* textErrors(block.end, '段落の end');
    }
    if (kind === 'box' || kind === 'row') yield* blockErrors(block[kind]);
    if (kind === 'list') {
      if (isTextList(block.list)) for (const word of block.list) yield* markupErrors(word);
      else yield '語群に空のものがある';
    }
    if (kind === 'rows') yield* tableErrors(block);
  }
}

// 肢。文章か、資料と同じ形（仕訳の入った肢など）
export function* statementErrors(statements) {
  if (!Array.isArray(statements) || statements.length === 0) yield 'ない';
  else for (const item of statements) yield* Array.isArray(item) ? blockErrors(item) : textErrors(item, '肢');
}

// 選択肢。1つの文か、いくつかの欄（当てはまるものがない欄は空でよい）。欄の見出し（head）は、欄に分かれたものにだけ付ける
export function* choiceErrors({ choices, head }) {
  if (!Array.isArray(choices) || choices.length < 2) {
    yield 'choices（選択肢）が足りない';
    return;
  }
  const columns = Array.isArray(choices[0]) ? choices[0].length : 0;
  const isRow = (choice) =>
    Array.isArray(choice) && choice.length === columns && choice.every((text) => typeof text === 'string') && choice.some(isText);
  if (columns === 0 ? !isTextList(choices) : !choices.every(isRow)) {
    yield 'choices（選択肢）に空のものがあるか、欄の数がそろっていない';
    return;
  }
  for (const text of choices.flat()) yield* markupErrors(text);
  if (head === undefined) return;
  if (columns === 0) yield 'head（選択肢の見出し）は、欄に分かれた選択肢にだけ付ける';
  else yield* cellErrors(head, columns);
}
