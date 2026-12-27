// 出典と、加工した旨の書き方（公認会計士・監査審査会の「利用ルールについて」の記載例に合わせる）
//   「（資料の名前）」（公認会計士・監査審査会）（ページのURL）を加工して作成（○年○月○日に利用）

const PUBLISHER = '公認会計士・監査審査会';

export const ANSWER_NOTE = '正解は試験当時のものです。その後の法令や会計・監査の基準の改正で、変わっていることがあります。';
// 解説を直して、いまの条文と照らし直したら、日付も直す
export const LAW_NOTE = '条番号は、2026年12月25日の法令のものです。';

// 2026-12-25 → 2026年12月25日
export function formatAccessed(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

// 解答画面の下に出す短い形（くわしい出典は「出典・設定」に出す）
export function shortCitation(exam) {
  // 回の名前（name）を付けたのは、1年に1回だけで、試験の名前に回の番号がない年（令和3年）
  const sitting = exam.name ? exam.year : exam.fullName;
  return `出典：${sitting}短答式試験（${PUBLISHER}）を加工して作成`;
}

// 「出典・設定」に出す形。資料ごとに { title, url } を並べる
export function fullCitation(exam) {
  return {
    sources: exam.sources.map(({ title, url }) => ({ label: `「${title}」（${PUBLISHER}）`, url })),
    suffix: `を加工して作成（${formatAccessed(exam.accessed)}に利用）`,
  };
}
