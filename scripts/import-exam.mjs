// 本試験の問題と正解を、審査会のページから取り込む。1回分ずつ。企業法だけ（ほかの3科目は、表や資料が多いので読めない）。
//   node scripts/import-exam.mjs （「試験問題及び答案用紙について」の URL） （「合格発表等について」の URL）
// 問題は data/exam/law.json に、出典は data/exam/exams.json に入る（同じ回があれば入れ替える）。
// 要るもの：curl と pdftotext（Ubuntu なら poppler-utils と、日本語の対応表の poppler-data）。
// 平成25年第Ⅰ回から令和8年第Ⅱ回までの冊子の形を読める：1ページに1問・肢ア〜エ・選択肢は「アイ」のような組合せが5つか6つ。
// この形と違うところ、問題と正解の数が合わないところ、配点の合計が100点にならないところがあれば、何も書かずに止まる。

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatJson } from './format.mjs';

const PAIRS = ['アイ', 'アウ', 'アエ', 'イウ', 'イエ', 'ウエ'];
const EXAM_DIR = resolve(import.meta.dirname, '../data/exam');

// 審査会が、冊子を公開したあとに直した文。冊子の本文は直っていないので、取り込むときに直す
const CORRECTIONS = {
  // 平成30年第Ⅰ回の問題のページにある「企業法の試験問題の修正について」（平成29年12月11日）
  'law-2018-1-18': ['当該吸収分割株式会社である。', '当該吸収分割株式会社のみである。'],
};

// 字の間の空白と、目に見えない組版用の文字を取り、数字を半角に、「〜」を「～」にそろえる
export const clean = (text) =>
  text
    .replace(/[\s\p{Cc}]/gu, '')
    .replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
    .replaceAll('｡', '。')
    .replaceAll('〜', '～');

// 年度の西暦：平成25年 → 2013
export function westernYear(label) {
  const [, era, year] = label.match(/^(平成|令和)(\d+)年$/);
  return (era === '平成' ? 1988 : 2018) + Number(year);
}

// ページや表の題 → 回。「第Ｉ回」「第 II 回」「第２回」のような書き方も読む。
// 1回だけの年（令和3年）は、題に回の番号がない。sitting は、冊子の見出しと同じ「平成25年第Ⅰ回」「令和3年」
export function readTitle(title) {
  const name = clean(title).replaceAll('Ｉ', 'I');
  const [, year, number] = name.match(/((?:平成|令和)\d+年)公認会計士試験(?:第(I|Ⅰ|II|Ⅱ|2)回)?短答式試験の/) ?? [];
  if (!year) return null;
  if (!number) return { year, session: 1, name: '短答式', sitting: year };
  const session = ['I', 'Ⅰ'].includes(number) ? 1 : 2;
  return { year, session, sitting: `${year}第${session === 1 ? 'Ⅰ' : 'Ⅱ'}回` };
}

// 語（x・y は位置）を、見た目のとおりの行にまとめる。上から下・左から右の順。
// 同じ行でも高さが少しずれていることがあるので、行の間（17ポイントほど）より十分小さい差は同じ行とみなす
export function toLines(words) {
  const lines = [];
  for (const word of words.toSorted((a, b) => a.y - b.y)) {
    const line = lines.at(-1);
    if (line && word.y - line[0].y < 6) line.push(word);
    else lines.push([word]);
  }
  return lines.map((line) => line.sort((a, b) => a.x - b.x));
}

const textOf = (words) => clean(words.map((word) => word.text).join(''));

// 問題冊子のページごとの行 → 問題の一覧。sitting は「令和8年第Ⅱ回」
export function parseQuestions(pages, sitting) {
  const head = `${sitting}短答式企業法`;
  const texts = pages
    .map((lines) => textOf(lines.flat()))
    .filter((text) => text.startsWith(`${head}問題`)) // 表紙と白紙のページを除く
    .map((text) => text.slice(head.length));
  if (texts.length === 0) throw new Error(`${sitting}：問題のページがない（poppler-data がないか、冊子に文字の情報がない）`);

  let points = 0;
  const questions = texts.map((text, index) => {
    const no = index + 1;
    // 「．」は、肢と選択肢の見出しにだけ使われている
    const shape = new RegExp(`^問題${no}([^．]+)ア．([^．]+)イ．([^．]+)ウ．([^．]+)エ．([^．]+?)((?:\\d．[ア-エ]{2})+)(.*)$`);
    const [, stem, a, i, u, e, list, rest] = text.match(shape) ?? [];
    const choices = list?.split(/\d．/).slice(1) ?? [];
    const isUsual =
      choices.length >= 5 &&
      list === choices.map((pair, order) => `${order + 1}．${pair}`).join('') &&
      choices.join() === PAIRS.filter((pair) => choices.includes(pair)).join() &&
      !/[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}]/u.test(rest); // 残りはページ番号だけのはず
    if (!isUsual) throw new Error(`${sitting} 問題${no}：いつもの形でない\n${text}`);
    points += Number(stem.match(/（(\d)点）$/)?.[1] ?? 0);
    return { no, text: stem, statements: [a, i, u, e], choices };
  });
  // 平成25年の2回は、問題ごとの配点が書かれていない（表紙に「各5点」）
  if (points !== 100 && !(points === 0 && sitting.startsWith('平成25年'))) {
    throw new Error(`${sitting}：配点の合計が ${points}点（読めていない問題があるかもしれない）`);
  }
  return questions;
}

// 「問題1 3」のような行の一覧 → 正解の一覧
function readAnswers(rows, sitting) {
  return rows.map((row, index) => {
    const no = index + 1;
    const mark = row.match(new RegExp(`^問題${no}([1-6]|-)$`))?.[1];
    if (!mark) throw new Error(`${sitting} 問題${no}：正解が読めない（${row}）`);
    return mark === '-' ? [] : [Number(mark)]; // 「-」は正解なし。理由（note）を手で書くまで、点検で止まる
  });
}

function checkSitting(title, sitting) {
  if (readTitle(title)?.sitting !== sitting) throw new Error(`${sitting}：正解の表が別の回のもの（${title}）`);
}

// 正解の表（PDF）の行 → 正解の一覧。一番右の【企業法】の列だけを、位置で読む
export function parseAnswers(lines, sitting) {
  checkSitting(textOf(lines[0]), sitting);
  const headIndex = lines.findIndex((line) => line.at(-1).text === '【企業法】');
  if (headIndex < 0) throw new Error(`${sitting}：正解の表に【企業法】の列がない`);
  const edge = lines[headIndex].at(-1).x - 30; // 隣の【監査論】の正解と、企業法の問題番号の間

  const rows = lines
    .slice(headIndex + 1)
    .map((line) => textOf(line.filter((word) => word.x > edge)))
    .filter((text) => /^問題\d/.test(text));
  return readAnswers(rows, sitting);
}

const plain = (html) => html.replace(/<[^>]+>/g, '').replaceAll('&nbsp;', ' ').trim();

// 正解の表（ページ。平成25年だけ） → 正解の一覧
export function parseAnswerPage(html, sitting) {
  checkSitting(plain(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? ''), sitting);
  const table = html.match(/<caption>\s*【企業法】[\s\S]*?<\/table>/i)?.[0] ?? '';
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, row]) => clean(plain(row)));
  return readAnswers(rows.filter((row) => /^問題\d/.test(row)), sitting);
}

const run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });

const download = (url, ...options) => run('curl', ['-fsSL', '--max-time', '60', ...options, url]);

// ページの題（回と出典）と、リンクの文字が label に当たるファイルの場所。topic は、そのページの題に入っているはずの言葉
function readPage(url, topic, label) {
  if (!url?.startsWith('https://www.fsa.go.jp/cpaaob/')) throw new Error(`審査会のページの URL ではない：${url}`);
  const html = download(url);
  const title = plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/：公認会計士・監査審査会$/, '');
  const exam = readTitle(title);
  if (!exam || !topic.test(title)) throw new Error(`${topic} のページではない：${title}`);

  const links = [...html.matchAll(/<a\s[^>]*href="([^"]+\.(?:pdf|html))"[^>]*>([\s\S]*?)<\/a>/gi)];
  const link = links.find(([, , text]) => label.test(clean(plain(text))));
  if (!link) throw new Error(`${title}：${label} のリンクが見つからない`);
  const roman = exam.sitting.match(/第.回/)?.[0];
  return {
    ...exam,
    source: { title: roman ? title.replace(/第[^回]+回/, roman) : title, url },
    file: new URL(link[1], url).href,
  };
}

// PDF のページごとの、紙の幅と語
function readPdf(url, dir) {
  const pdf = join(dir, 'file.pdf');
  download(url, '-o', pdf);
  const pages = [];
  for (const row of run('pdftotext', ['-tsv', pdf, '-']).split('\n')) {
    const cells = row.split('\t');
    const [level, page] = cells;
    const [left, top, width, height] = cells.slice(6, 10).map(Number);
    if (level === '1') pages.push({ width, words: [] });
    if (level === '5') pages[Number(page) - 1].words.push({ x: left, y: top + height / 2, text: cells[11] });
  }
  return pages;
}

// 冊子の本文の語だけにする。令和2年第Ⅰ回までの冊子は、紙の左か右の端（縦書き）と下に回の名前が入っていて、本文の行に混ざる。
// 平成30年第Ⅰ回の問題18は、上の端に直しの知らせがある（CORRECTIONS）。A4 でない冊子（令和6年第Ⅱ回）には、どれもない
export const bodyWords = ({ width, words }) =>
  Math.round(width) === 595 ? words.filter(({ x, y }) => x > 72 && x < 535 && y > 36 && y < 768) : words;

const readJson = (name) => JSON.parse(readFileSync(join(EXAM_DIR, name), 'utf8'));
const writeJson = (name, value) => writeFileSync(join(EXAM_DIR, name), `${formatJson(value)}\n`);

// 新しい回を上に、問題は番号の順に
const newestFirst = (items) =>
  items.toSorted((a, b) => westernYear(b.year) - westernYear(a.year) || b.session - a.session || a.no - b.no);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = mkdtempSync(join(tmpdir(), 'exam-'));
  try {
    const [questionUrl, answerUrl] = process.argv.slice(2);
    const asked = readPage(questionUrl, /の試験問題及び答案用紙について$/, /^企業法/);
    const answered = readPage(answerUrl, /の合格発表等?について$/, /正解/);
    if (asked.sitting !== answered.sitting) throw new Error('2つのページの回が違う');

    const { year, session, name, sitting } = asked;
    const parsed = parseQuestions(readPdf(asked.file, dir).map(bodyWords).map(toLines), sitting);
    const answers = answered.file.endsWith('.pdf')
      ? parseAnswers(toLines(readPdf(answered.file, dir)[0].words), sitting)
      : parseAnswerPage(download(answered.file), sitting);
    if (parsed.length !== answers.length) throw new Error(`${sitting}：問題が ${parsed.length}、正解が ${answers.length} で、数が合わない`);

    const old = readJson('law.json').questions;
    const questions = parsed.map(({ no, ...question }, index) => {
      const id = `law-${westernYear(year)}-${session}-${String(no).padStart(2, '0')}`;
      const { revised, note } = old.find((item) => item.id === id) ?? {}; // 手で書いた注意（改正・正解なしの理由など）は、取り込み直しても残す
      return { id, year, session, subject: 'law', no, ...question, answer: answers[index], ...(revised && { revised }), ...(note && { note }) };
    });
    for (const question of questions) {
      const [from, to] = CORRECTIONS[question.id] ?? [];
      if (!from) continue;
      if (question.statements.filter((text) => text.includes(from)).length !== 1) throw new Error(`${question.id}：直すはずの文がない`);
      question.statements = question.statements.map((text) => text.replace(from, to));
    }

    const others = (item) => item.year !== year || item.session !== session;
    const accessed = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }); // 2026-12-25 の形
    const exam = { year, session, ...(name && { name }), sources: [asked.source, answered.source], accessed };
    writeJson('law.json', { questions: newestFirst([...old.filter(others), ...questions]) });
    writeJson('exams.json', newestFirst([...readJson('exams.json').filter(others), exam]));
    console.log(`${sitting}：${questions.length}問を取り込んだ（正解 ${answers.map(([n]) => n ?? 'なし').join(' ')}）`);
  } catch (error) {
    console.error(`取り込みをやめた：${error.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(dir, { recursive: true });
  }
}
