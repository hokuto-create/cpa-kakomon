import { widthOf } from './markup.js';

// 正誤の判定。answer は「正解として扱う番号」の配列：
//   [2]    ふつうの問題
//   [2, 5] どちらも正解
//   []     正解なし。審査会の扱いに合わせて、どれを選んでも正解にする

export const isVoid = (question) => question.answer.length === 0;

export const isCorrect = (question, choice) => isVoid(question) || question.answer.includes(choice);

// 選択肢の並べ方：
//   'columns' いくつかの欄に分かれていて、欄の見出し（head）がある
//   'items'   いくつかに分かれているが、「ア　120円」のように記号が付いていて、見出しはない
//   'short'   「アイ」や「12,500」のように短い（3列。狭い画面では2列）
//   'middle'  「1,234,567千円」くらいの長さ（幅に入るだけ並べる。多くても3列）
//   'long'    文章（1列）
export function choiceLayout({ choices, head }) {
  if (Array.isArray(choices[0])) return head ? 'columns' : 'items';
  const width = Math.max(...choices.map(widthOf));
  if (width <= 4) return 'short';
  return width <= 10 ? 'middle' : 'long';
}

// 短い選択肢は中身も添える：2（アウ）
export function answerText(question) {
  const withText = ['short', 'middle'].includes(choiceLayout(question));
  return question.answer.map((n) => (withText ? `${n}（${question.choices[n - 1]}）` : `${n}`)).join('または ');
}

export const LETTERS = 'アイウエオカキクケコ'; // 肢の記号

// 「誤っているもの」の組合せを選ぶ問題か（ほとんどは平成28年まで）
const ASKS_WRONG = /(誤っている|正しくない|異なる)(と考えられる)?ものが/;
// 正しいか誤りかを聞いていない問題（発生した順に並べる・空欄に入る用語を選ぶ）。肢の○×は意味を持たない
const ASKS_NEITHER = /並べ替えたとき|空欄に1回だけ/;

// 肢ごとの○×（○が true）。「アウ」のような組合せを選ぶ問題で、正解の組合せに入っている肢が○。
// 誤っているものの組合せを選ぶ問題では逆に、正解の組合せに入っている肢が×。
// 組合せの問題でないとき・正しいか誤りかを聞いていないとき・正解が1つに決まらないときは null
export function statementMarks({ text, statements, choices, answer }) {
  const letters = [...LETTERS.slice(0, statements.length)];
  const inPairs = choices.every((choice) => typeof choice === 'string' && [...choice].every((letter) => letters.includes(letter)));
  if (!inPairs || ASKS_NEITHER.test(text) || answer.length !== 1) return null;
  return letters.map((letter) => choices[answer[0] - 1].includes(letter) !== ASKS_WRONG.test(text));
}
