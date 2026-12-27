// 問題の文と表の読み方。画面（components/Blocks.jsx）とデータの点検（scripts/check-data.mjs）で使う。

// 文の中の印：下線・上付き・四角で囲んだ空欄・分数（<frac>分子|分母</frac>）。重ねては使わない
const TAG = /<(u|sup|box|frac)>(.*?)<\/\1>/gs;

// 'ア<u>イ</u>ウ' → [{ text: 'ア' }, { tag: 'u', text: 'イ' }, { text: 'ウ' }]
export function parseMarkup(source) {
  const parts = [];
  let end = 0;
  for (const { 0: whole, 1: tag, 2: text, index } of source.matchAll(TAG)) {
    if (index > end) parts.push({ text: source.slice(end, index) });
    parts.push({ tag, text });
    end = index + whole.length;
  }
  if (end < source.length) parts.push({ text: source.slice(end) });
  return parts;
}

export const plainText = (source) => source.replace(TAG, '$2');

// 一番長い行の幅。全角の字を1、半角の字を0.6と数える
export function widthOf(source) {
  const lines = plainText(source).split('\n');
  return Math.max(...lines.map((line) => [...line].reduce((sum, char) => sum + (char < '\u1000' ? 0.6 : 1), 0)));
}

// 表のますの置き場所。ますは文字列か { t, cs（またがる列の数）, rs（またがる行の数）, a（揃え） }。
// またがれたますは rows に書かれていないので、上から順に空いている列に置いていく。ますの数が合わなければ null
export function placeCells(rows, columns) {
  const taken = rows.map(() => Array(columns).fill(false));
  const placed = [];
  for (const [row, cells] of rows.entries()) {
    const line = [];
    for (const cell of cells) {
      const { t: text, cs = 1, rs = 1, a = null } = typeof cell === 'string' ? { t: cell } : cell;
      const column = taken[row].indexOf(false);
      if (column < 0 || row + rs > rows.length || column + cs > columns) return null;
      for (let r = row; r < row + rs; r += 1) {
        for (let c = column; c < column + cs; c += 1) {
          if (taken[r][c]) return null;
          taken[r][c] = true;
        }
      }
      line.push({ text, row, column, cs, rs, align: a });
    }
    placed.push(line);
  }
  return taken.flat().every(Boolean) ? placed : null;
}
