// 無料と有料の線引きは、ここだけに書く。
//   無料：年度別、正誤の記録（まちがえた問題の解き直しも）、分野別のうち subjects.js の freeFields
//   有料：全分野の分野別、解説、苦手分析

export const canUseField = (subject, field, paid) => paid || subject.freeFields.includes(field);
export const canReadExplanation = (paid) => paid;
export const canSeeAnalysis = (paid) => paid;
