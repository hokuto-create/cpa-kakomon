// 出典と、加工した旨の書き方（公認会計士・監査審査会の「利用ルールについて」の記載例に合わせる）
//   「（資料の名前）」（公認会計士・監査審査会）（ページのURL）を加工して作成（○年○月○日に利用）

const PUBLISHER = '公認会計士・監査審査会';

export const SAMPLE_NOTE = 'サンプル：このアプリのために作った仮の問題です。本試験の問題ではありません。';

export const ANSWER_NOTE = '正解は試験当時のものです。その後の法改正で変わっていることがあります。';

// 2026-12-25 → 2026年12月25日
export function formatAccessed(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

// 解答画面の下に出す短い形（くわしい出典は「出典・設定」に出す）
export function shortCitation(exam) {
  if (exam.sample) return SAMPLE_NOTE;
  return `出典：${exam.fullName}短答式試験（${PUBLISHER}）を加工して作成`;
}

// 「出典・設定」に出す形。資料ごとに { title, url } を並べる
export function fullCitation(exam) {
  return {
    sources: exam.sources.map(({ title, url }) => ({ label: `「${title}」（${PUBLISHER}）`, url })),
    suffix: `を加工して作成（${formatAccessed(exam.accessed)}に利用）`,
  };
}
