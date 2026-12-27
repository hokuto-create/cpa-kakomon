// 科目と、その分野の並び。科目は、短答式試験の日の時間割の順。
// id は、問題の id の頭と、data/exam のファイルの名前に使う（変えない）。short は、狭いところに出す名前。
// 分野の区切りは、審査会の「出題範囲の要旨」と、企業法は会社法の編・章の順に合わせる（予備校の目次は使わない）。
// 分野を付けていない科目（fields が空）では、分野別・苦手分析に「準備中」と出る。
// 一部の回にだけ付けた科目は partial にする（「出典・設定」に「一部の回」と出る）
export const SUBJECTS = [
  {
    id: 'law',
    name: '企業法',
    short: '企業法',
    fields: [
      '商法',
      '会社法総則',
      '設立',
      '株式・新株予約権',
      '機関',
      '計算',
      '定款変更・解散・清算',
      '持分会社',
      '社債',
      '組織変更・組織再編',
      '外国会社・罰則',
      '金融商品取引法',
    ],
    freeFields: ['設立'], // 無料版でも解ける分野
  },
  { id: 'mgmt', name: '管理会計論', short: '管理会計', fields: [], freeFields: [] },
  {
    id: 'audit',
    name: '監査論',
    short: '監査論',
    fields: [
      '監査総論',
      '公認会計士法',
      '金融商品取引法監査',
      '会社法監査',
      '一般基準・職業倫理',
      '品質管理',
      '不正への対応',
      '監査計画・リスク対応',
      '監査証拠・監査手続',
      '監査報告',
      '内部統制監査',
      '期中レビュー・保証業務',
    ],
    freeFields: ['監査総論'],
    partial: true, // 分野と解説を、まだ一部の回にしか付けていない
  },
  { id: 'fin', name: '財務会計論', short: '財務会計', fields: [], freeFields: [] },
];

export const findSubject = (id) => SUBJECTS.find((subject) => subject.id === id);

// 問題の id（law-2026-2-01）から、科目を求める
export const subjectOf = (questionId) => findSubject(questionId.split('-')[0]);
