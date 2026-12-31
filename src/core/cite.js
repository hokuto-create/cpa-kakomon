// 出典と、加工した旨の書き方（公認会計士・監査審査会の「利用ルールについて」の記載例に合わせる）
//   「（資料の名前）」（公認会計士・監査審査会）（ページのURL）を加工して作成（○年○月○日に利用）

const PUBLISHER = '公認会計士・監査審査会';

export const ANSWER_NOTE = '正解は試験当時のものです。その後の法令や会計・監査の基準の改正で、変わっていることがあります。';
// 解説の下に出す、引用した法令・基準の時点（科目ごと）。解説を直して、いまの条文・基準と照らし直したら、日付も直す
export const EXPLANATION_NOTES = {
  law: '条番号は、2026年12月25日の法令のものです。',
  audit:
    '条番号と、基準・報告書の番号は、2026年12月27日のものです。「監基報」は監査基準報告書、「品基報」は品質管理基準報告書、「内基報」は財務報告内部統制監査基準報告書、「レ基報」は期中レビュー基準報告書です。',
  fin: '会計基準などの項と条番号は、2026年12月30日に適用されているものです。「○○会計基準」「○○適用指針」は企業会計基準委員会の企業会計基準と適用指針、「○○実務指針」「○○Q&A」は同委員会の移管指針です。公表ずみで、まだ適用されていない基準で変わるところは、注（※）に書いています。',
};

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
