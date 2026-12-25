// 本試験の問題と正解（企業法）を、審査会のページから取り込む。1回分ずつ。
//   node scripts/import-exam.mjs （「試験問題及び答案用紙について」の URL） （「合格発表等について」の URL）
// 問題は data/exam/questions.json に、出典は data/exam/exams.json に入る（同じ回があれば入れ替える）。
// 要るもの：curl と pdftotext（Ubuntu なら poppler-utils と、日本語の対応表の poppler-data）。
// いつもの形（1ページに1問・20問・肢ア〜エ・選択肢1〜6）と違うところがあれば、何も書かずに止まる。

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const COUNT = 20;
const CHOICES = ['アイ', 'アウ', 'アエ', 'イウ', 'イエ', 'ウエ'];
const SESSIONS = { Ⅰ: 1, Ⅱ: 2 };
const EXAM_DIR = resolve(import.meta.dirname, '../data/exam');

// 字の間の空白と、目に見えない組版用の文字を取り、数字を半角にそろえる
export const clean = (text) =>
  text
    .replace(/[\s\p{Cc}]/gu, '')
    .replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
    .replaceAll('｡', '。');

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

// 問題冊子のページごとの行 → 20問。sitting は「令和8年第Ⅱ回」
export function parseQuestions(pages, sitting) {
  const head = `${sitting}短答式企業法`;
  const choices = CHOICES.map((pair, index) => `${index + 1}．${pair}`).join('');
  const texts = pages
    .map((lines) => textOf(lines.flat()))
    .filter((text) => text.startsWith(`${head}問題`)) // 表紙と白紙のページを除く
    .map((text) => text.slice(head.length));
  if (texts.length !== COUNT) {
    throw new Error(`${sitting}：問題のページが ${texts.length}（${COUNT} のはず。0 なら、poppler-data がないか、冊子に文字の情報がない）`);
  }

  return texts.map((text, index) => {
    const no = index + 1;
    // 「．」は、肢と選択肢の見出しにだけ使われている
    const shape = new RegExp(`^問題${no}([^．]+（5点）)ア．([^．]+)イ．([^．]+)ウ．([^．]+)エ．([^．]+)${choices}(.*)$`);
    const [, stem, a, i, u, e, rest] = text.match(shape) ?? [];
    // 残りはページ番号だけのはず
    if (!stem || /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}]/u.test(rest)) {
      throw new Error(`${sitting} 問題${no}：いつもの形でない\n${text}`);
    }
    return { no, text: stem, statements: [a, i, u, e], choices: CHOICES };
  });
}

// 正解の表の行 → 20問の正解。一番右の【企業法】の列だけを、位置で読む
export function parseAnswers(lines, sitting) {
  const title = textOf(lines[0]);
  if (!title.startsWith(sitting.replace('第', '公認会計士試験第'))) throw new Error(`${sitting}：正解の表が別の回のもの（${title}）`);
  const headIndex = lines.findIndex((line) => line.at(-1).text === '【企業法】');
  if (headIndex < 0) throw new Error(`${sitting}：正解の表に【企業法】の列がない`);
  const edge = lines[headIndex].at(-1).x - 30; // 隣の【監査論】の正解と、企業法の問題番号の間

  const rows = lines
    .slice(headIndex + 1)
    .map((line) => textOf(line.filter((word) => word.x > edge)))
    .filter((text) => /^問題\d/.test(text));
  return Array.from({ length: COUNT }, (_, index) => {
    const no = index + 1;
    const mark = rows[index]?.match(new RegExp(`^問題${no}([1-6]|-)$`))?.[1];
    if (!mark) throw new Error(`${sitting} 問題${no}：正解が読めない（${rows[index]}）`);
    return mark === '-' ? [] : [Number(mark)]; // 「-」は正解なし。理由（note）を手で書くまで、点検で止まる
  });
}

const run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });

// ページの題（回）と、リンクの文字が pdfName に当たる PDF を取ってくる
function fetchPage(url, ending, pdfName, dir) {
  if (!url?.startsWith('https://www.fsa.go.jp/cpaaob/')) throw new Error(`審査会のページの URL ではない：${url}`);
  const html = run('curl', ['-fsSL', '--max-time', '60', url]);
  const plain = (part) => part.replace(/<[^>]+>/g, '').replaceAll('&nbsp;', ' ').trim();
  const title = plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const [, year, roman] = clean(title).match(/^令和(\d+)年公認会計士試験第([ⅠⅡ])回短答式試験の/) ?? [];
  if (!year || !title.endsWith(ending)) throw new Error(`「…${ending}」のページではない：${title}`);

  const links = [...html.matchAll(/<a\s[^>]*href="([^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi)];
  const link = links.find(([, , label]) => pdfName.test(clean(plain(label))));
  if (!link) throw new Error(`${title}：${pdfName} の PDF が見つからない`);
  const pdf = join(dir, `${ending}.pdf`);
  run('curl', ['-fsSL', '--max-time', '60', '-o', pdf, new URL(link[1], url).href]);
  return { source: { title, url }, year: Number(year), roman, pages: readPages(pdf) };
}

function readPages(pdf) {
  const pages = [];
  for (const row of run('pdftotext', ['-tsv', pdf, '-']).split('\n')) {
    const cells = row.split('\t');
    if (cells[0] !== '5') continue; // 5 が語
    const [left, top, , height] = cells.slice(6, 10).map(Number);
    (pages[Number(cells[1])] ??= []).push({ x: left, y: top + height / 2, text: cells[11] });
  }
  return pages.filter(Boolean).map(toLines);
}

const readJson = (name) => JSON.parse(readFileSync(join(EXAM_DIR, name), 'utf8'));

// 新しい回を上にして書く。選択肢と正解は1行にまとめる
function writeJson(name, items) {
  const yearOf = (item) => Number(item.year.match(/\d+/)[0]);
  items.sort((a, b) => yearOf(b) - yearOf(a) || b.session - a.session || a.no - b.no);
  const json = JSON.stringify(items, null, 2).replace(/"(choices|answer)": \[[^\]]*\]/g, (list) =>
    list.replace(/\s*\n\s*/g, ' ').replace('[ ', '[').replace(' ]', ']'),
  );
  writeFileSync(join(EXAM_DIR, name), `${json}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = mkdtempSync(join(tmpdir(), 'exam-'));
  try {
    const [questionUrl, answerUrl] = process.argv.slice(2);
    const asked = fetchPage(questionUrl, '試験問題及び答案用紙について', /^企業法/, dir);
    const answered = fetchPage(answerUrl, '合格発表等について', /正解/, dir);
    if (asked.year !== answered.year || asked.roman !== answered.roman) throw new Error('2つのページの回が違う');

    const sitting = `令和${asked.year}年第${asked.roman}回`;
    const year = `令和${asked.year}年`;
    const session = SESSIONS[asked.roman];
    const answers = parseAnswers(answered.pages[0], sitting);
    const questions = parseQuestions(asked.pages, sitting).map(({ no, ...question }, index) => ({
      id: `law-${2018 + asked.year}-${session}-${String(no).padStart(2, '0')}`,
      year,
      session,
      subject: 'law',
      no,
      ...question,
      answer: answers[index],
    }));

    const others = (item) => item.year !== year || item.session !== session;
    const accessed = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }); // 2026-12-25 の形
    writeJson('questions.json', [...readJson('questions.json').filter(others), ...questions]);
    writeJson('exams.json', [
      ...readJson('exams.json').filter(others),
      { year, session, sources: [asked.source, answered.source], accessed },
    ]);
    console.log(`${sitting}：${questions.length}問を取り込んだ（正解 ${answers.map(([n]) => n ?? 'なし').join(' ')}）`);
  } catch (error) {
    console.error(`取り込みをやめた：${error.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(dir, { recursive: true });
  }
}
